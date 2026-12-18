import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { CursoEstagio } from '../src/generated/prisma/client.js';
import request from 'supertest';
import { startTestDatabase } from '../tests/helpers/database.js';

const password = 'RadiologiaDemo2026!';
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());

process.env.NODE_ENV = 'development';
process.env.EMAIL_MODE = 'disabled';
delete process.env.LEGAL_DEMO_MODE;
delete process.env.LEGAL_CONFIG_PATH;
delete process.env.DEMO_EMAIL_INBOX;

const check = process.argv.includes('--check');
const { prisma, database, socket, createCoordinator } = await startTestDatabase(check ? 55445 : 55444);
let server: Server | undefined;
async function stop() {
  if (server) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  await socket.stop();
  await database.close();
}

async function seedCourse(curso: CursoEstagio) {
  const label = curso === 'radiologia' ? 'Radiologia' : 'Enfermagem';
  const code = curso === 'radiologia' ? 'RAD' : 'ENF';
  const emails = { coordinator: 'coord.' + curso + '@example.test', supervisor: 'supervisao.' + curso + '@example.test', student: 'estudante.' + curso + '@example.test' };
  const institution = await prisma.instituicao.create({ data: { nome: 'Escola Fictícia - ' + label, curso } });
  const instituicaoId = institution.id;
  const coord = await createCoordinator({ instituicaoId, nome: 'Coordenação de ' + label, email: emails.coordinator, senha: password });
  const { senhaHash } = await prisma.usuario.findUniqueOrThrow({ where: { id: coord.id } });
  const supervisor = await prisma.usuario.create({ data: { instituicaoId, senhaHash, nome: 'Supervisora Fictícia', perfil: 'professora', email: emails.supervisor } });
  const otherSupervisor = await prisma.usuario.create({ data: { instituicaoId, senhaHash, nome: 'Outra Supervisora Fictícia', perfil: 'professora', email: 'outra.' + curso + '@example.test' } });
  const student = await prisma.usuario.create({ data: { instituicaoId, senhaHash, nome: 'Estudante Fictícia', perfil: 'aluno', email: emails.student } });
  const turma = await prisma.turma.create({ data: { instituicaoId, codigo: code + '-DEMO' } });
  const disciplina = await prisma.disciplina.create({ data: { instituicaoId, codigo: code + '-DEMO', nome: 'Prática supervisionada em ' + label, cargaHorariaTotal: 40 } });
  const campo = await prisma.campoEstagio.create({ data: { instituicaoId, nome: 'Campo fictício de ' + label } });
  const group = await prisma.estagio.create({ data: { instituicaoId, codigo: code + '-GRUPO-01', turmaId: turma.id, disciplinaId: disciplina.id, campoEstagioId: campo.id, professoraId: supervisor.id, criadoPorId: coord.id } });
  const enrollment = { instituicaoId, turmaId: turma.id, alunoId: student.id, criadoPorId: coord.id, iniciadoEm: new Date(day + 'T00:00:00Z') };
  const matricula = await prisma.matriculaTurma.create({ data: enrollment });
  const link = await prisma.vinculoEstagio.create({ data: { ...enrollment, estagioId: group.id, disciplinaId: disciplina.id, matriculaId: matricula.id } });
  const { create } = await import('../src/agenda/service.js');
  const sessao = await create(coord, { estagioId: group.id, data: day, horaInicio: '08:00', horaFim: '12:00' });

  return { emails, supervisor, otherSupervisor, student, group, link, sessao };
}

try {
  const radiology = await seedCourse('radiologia');
  const nursing = await seedCourse('enfermagem');
  const { emails, supervisor, otherSupervisor, link, sessao } = radiology;
  const { createSharedApp } = await import('../src/app.js');
  const app = createSharedApp();

  if (check) {
    const http = request(app);
    async function login(email: string, prefix = '/radiologia') {
      const response = await http.post(prefix + '/auth/login').send({ email, senha: password }).expect(200);
      return { Authorization: 'Bearer ' + response.body.accessToken };
    }
    const coordAuth = await login(emails.coordinator);
    const supervisorAuth = await login(emails.supervisor);
    const otherSupervisorAuth = await login(otherSupervisor.email);
    const studentAuth = await login(emails.student);
    const attendance = { lancamentos: [{ vinculoId: link.id, versao: 0, situacao: 'presente' }] };
    const draft = { sessaoId: sessao.id, vinculoId: link.id, data: day, horaInicio: '08:00', horaFim: '12:00', atividades: 'Observei a rotina do setor em ambiente simulado.' };
    await http.post('/radiologia/frequencia/registros').set(studentAuth).send(draft).expect(409);
    await http.put('/radiologia/agenda/sessoes/' + sessao.id + '/chamada').set(studentAuth).send(attendance).expect(403);
    await http.put('/radiologia/agenda/sessoes/' + sessao.id + '/chamada').set(otherSupervisorAuth).send(attendance).expect(404);
    await http.put('/radiologia/agenda/sessoes/' + sessao.id + '/chamada').set(supervisorAuth).send(attendance).expect(200);
    const created = await http.post('/radiologia/frequencia/registros').set(studentAuth).send(draft).expect(201);
    const { id, fichaId } = created.body.registro;
    await http.post('/radiologia/frequencia/registros/' + id + '/enviar').set(studentAuth).send({ versao: 1 }).expect(200);
    async function approvedMinutes() {
      const result = await http.get('/radiologia/frequencia/acompanhamento').set(coordAuth).expect(200);
      return result.body.vinculos.find((row: { fichaId: string }) => row.fichaId === fichaId)?.minutosAprovados;
    }
    assert.equal(await approvedMinutes(), 0);
    const approval = { registros: [{ id, versao: 2 }] };
    await http.post('/radiologia/frequencia/registros/aprovar').set(studentAuth).send(approval).expect(403);
    await http.post('/radiologia/frequencia/registros/aprovar').set(supervisorAuth).send(approval).expect(200);
    assert.equal(await approvedMinutes(), 240);
    const { body: { ficha } } = await http.get('/radiologia/frequencia/fichas/' + fichaId).set(coordAuth).expect(200);
    assert.equal(ficha.historicoAprovacoes[0].professoraNome, supervisor.nome);
    assert.equal(ficha.historicoAprovacoes[0].versao, 3);
    await http.post('/radiologia/frequencia/fichas/' + fichaId + '/fechar').set(supervisorAuth).send({ revisao: ficha.revisao, confirmar: true }).expect(404);
    const nursingCoord = await login(nursing.emails.coordinator, '');
    const nursingSupervisor = await login(nursing.emails.supervisor, '');
    const nursingStudent = await login(nursing.emails.student, '');
    await http.post('/auth/login').send({ email: emails.coordinator, senha: password }).expect(401);
    await http.post('/radiologia/auth/login').send({ email: nursing.emails.coordinator, senha: password }).expect(401);
    await http.get('/auth/me').set(coordAuth).expect(401);
    await http.get('/radiologia/auth/me').set(nursingCoord).expect(401);

    const nursingAttendance = { lancamentos: [{ vinculoId: nursing.link.id, versao: 0, situacao: 'presente' }] };
    await http.put('/agenda/sessoes/' + nursing.sessao.id + '/chamada').set(nursingSupervisor).send(nursingAttendance).expect(200);
    const nursingRecord = (await http.post('/frequencia/registros').set(nursingStudent)
      .send({ ...draft, vinculoId: nursing.link.id, sessaoId: nursing.sessao.id }).expect(201)).body.registro;

    for (const [prefix, auth, foreign, record] of [
      ['', nursingCoord, radiology, { id, fichaId }],
      ['/radiologia', coordAuth, nursing, nursingRecord],
    ] as const) {
      for (const path of [
        '/usuarios/' + foreign.student.id,
        '/academico/estagios/' + foreign.group.id,
        '/agenda/sessoes/' + foreign.sessao.id,
        '/frequencia/registros/' + record.id,
        '/frequencia/registros/' + record.id + '/historico',
        '/frequencia/fichas/' + record.fichaId,
        '/frequencia/alunos/' + foreign.student.id + '/horas',
      ]) await http.get(prefix + path).set(auth).expect(404);
      const monitoring = await http.get(prefix + '/frequencia/acompanhamento').set(auth).expect(200);
      assert.equal(monitoring.body.vinculos.length, 1);
      assert.notEqual(monitoring.body.vinculos[0].aluno.id, foreign.student.id);
    }
    await http.put('/agenda/sessoes/' + sessao.id + '/chamada').set(nursingSupervisor).send(attendance).expect(404);
    await http.put('/radiologia/agenda/sessoes/' + nursing.sessao.id + '/chamada').set(supervisorAuth).send(nursingAttendance).expect(404);
    await http.post('/frequencia/registros/aprovar').set(nursingSupervisor).send(approval).expect(404);
    await http.post('/radiologia/frequencia/registros/aprovar').set(supervisorAuth).send({ registros: [{ id: nursingRecord.id, versao: 1 }] }).expect(404);
    console.log('Piloto validado: login, chamada, envio, aprovação, 4h na coordenação, histórico e isolamento por curso nos dois sentidos.');
    await stop();
  } else {
    server = app.listen(3004, '127.0.0.1', () => console.log('API local compartilhada pelos cursos: http://127.0.0.1:3004'));
    server.once('error', (error) => { console.error(error.message); server = undefined; void stop().finally(() => { process.exitCode = 1; }); });
    for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void stop());
  }
} catch (error) {
  await stop();
  throw error;
}
