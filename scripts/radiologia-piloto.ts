import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { startTestDatabase } from '../tests/helpers/database.js';

const password = 'RadiologiaDemo2026!';
const emails = {
  coordinator: 'coord.radiologia@example.test',
  supervisor: 'supervisao.radiologia@example.test',
  student: 'estudante.radiologia@example.test',
};
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());

process.env.NODE_ENV = 'development';
process.env.EMAIL_MODE = 'disabled';
delete process.env.LEGAL_DEMO_MODE;
delete process.env.LEGAL_CONFIG_PATH;
delete process.env.DEMO_EMAIL_INBOX;

const { prisma, database, socket, createApp, createCoordinator } = await startTestDatabase(55444);
let server: ReturnType<ReturnType<typeof express>['listen']> | undefined;
async function stop() {
  if (server) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  await socket.stop();
  await database.close();
}

try {
  const institution = await prisma.instituicao.create({ data: { nome: 'Instituição Fictícia de Radiologia' } });
  const instituicaoId = institution.id;
  const coord = await createCoordinator({ instituicaoId, nome: 'Coordenação de Radiologia', email: emails.coordinator, senha: password });
  const { senhaHash } = await prisma.usuario.findUniqueOrThrow({ where: { id: coord.id } });
  const supervisor = await prisma.usuario.create({ data: { instituicaoId, senhaHash, nome: 'Supervisora Fictícia', perfil: 'professora', email: emails.supervisor } });
  const otherSupervisor = await prisma.usuario.create({ data: { instituicaoId, senhaHash, nome: 'Outra Supervisora Fictícia', perfil: 'professora', email: 'outra.radiologia@example.test' } });
  const student = await prisma.usuario.create({ data: { instituicaoId, senhaHash, nome: 'Estudante Fictícia', perfil: 'aluno', email: emails.student } });
  const turma = await prisma.turma.create({ data: { instituicaoId, codigo: 'RAD-DEMO' } });
  const disciplina = await prisma.disciplina.create({ data: { instituicaoId, codigo: 'RAD-DEMO', nome: 'Prática supervisionada em Radiologia', cargaHorariaTotal: 40 } });
  const campo = await prisma.campoEstagio.create({ data: { instituicaoId, nome: 'Campo de Radiologia Fictício' } });
  const group = await prisma.estagio.create({ data: { instituicaoId, codigo: 'RAD-GRUPO-01', turmaId: turma.id, disciplinaId: disciplina.id, campoEstagioId: campo.id, professoraId: supervisor.id, criadoPorId: coord.id } });
  const enrollment = { instituicaoId, turmaId: turma.id, alunoId: student.id, criadoPorId: coord.id, iniciadoEm: new Date(day + 'T00:00:00Z') };
  const matricula = await prisma.matriculaTurma.create({ data: enrollment });
  const link = await prisma.vinculoEstagio.create({ data: { ...enrollment, estagioId: group.id, disciplinaId: disciplina.id, matriculaId: matricula.id } });
  const { create } = await import('../src/agenda/service.js');
  const sessao = await create(coord, { estagioId: group.id, data: day, horaInicio: '08:00', horaFim: '12:00' });

  const app = express();
  app.post(['/frequencia/fichas/:id/fechar', '/frequencia/fichas/:id/avaliacao'], (_req, res) => {
    res.status(403).json({ erro: 'Esta operação ainda não está disponível no piloto de Radiologia.' });
  });
  app.use(createApp({ requireScheduledRecords: true }));

  if (process.argv.includes('--check')) {
    const http = request(app);
    async function login(email: string) {
      const response = await http.post('/auth/login').send({ email, senha: password }).expect(200);
      return { Authorization: 'Bearer ' + response.body.accessToken };
    }
    const coordAuth = await login(emails.coordinator);
    const supervisorAuth = await login(emails.supervisor);
    const otherSupervisorAuth = await login(otherSupervisor.email);
    const studentAuth = await login(emails.student);
    const attendance = { lancamentos: [{ vinculoId: link.id, versao: 0, situacao: 'presente' }] };
    const draft = { sessaoId: sessao.id, vinculoId: link.id, data: day, horaInicio: '08:00', horaFim: '12:00', atividades: 'Observei a rotina do setor em ambiente simulado.' };
    await http.post('/frequencia/registros').set(studentAuth).send(draft).expect(409);
    await http.put('/agenda/sessoes/' + sessao.id + '/chamada').set(studentAuth).send(attendance).expect(403);
    await http.put('/agenda/sessoes/' + sessao.id + '/chamada').set(otherSupervisorAuth).send(attendance).expect(404);
    await http.put('/agenda/sessoes/' + sessao.id + '/chamada').set(supervisorAuth).send(attendance).expect(200);
    const created = await http.post('/frequencia/registros').set(studentAuth).send(draft).expect(201);
    const { id, fichaId } = created.body.registro;
    await http.post('/frequencia/registros/' + id + '/enviar').set(studentAuth).send({ versao: 1 }).expect(200);
    async function approvedMinutes() {
      const result = await http.get('/frequencia/acompanhamento').set(coordAuth).expect(200);
      return result.body.vinculos.find((row: { fichaId: string }) => row.fichaId === fichaId)?.minutosAprovados;
    }
    assert.equal(await approvedMinutes(), 0);
    const approval = { registros: [{ id, versao: 2 }] };
    await http.post('/frequencia/registros/aprovar').set(studentAuth).send(approval).expect(403);
    await http.post('/frequencia/registros/aprovar').set(supervisorAuth).send(approval).expect(200);
    assert.equal(await approvedMinutes(), 240);
    const { body: { ficha } } = await http.get('/frequencia/fichas/' + fichaId).set(coordAuth).expect(200);
    assert.equal(ficha.historicoAprovacoes[0].professoraNome, supervisor.nome);
    assert.equal(ficha.historicoAprovacoes[0].versao, 3);
    await http.post('/frequencia/fichas/' + fichaId + '/fechar').set(supervisorAuth).send({ revisao: ficha.revisao, confirmar: true }).expect(403);
    console.log('Piloto validado: login, chamada, envio, aprovação, 4h na coordenação e histórico.');
    await stop();
  } else {
    server = app.listen(3004, '127.0.0.1', () => console.log('API local de Radiologia: http://127.0.0.1:3004'));
    server.once('error', (error) => { console.error(error.message); server = undefined; void stop().finally(() => { process.exitCode = 1; }); });
    for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void stop());
  }
} catch (error) {
  await stop();
  throw error;
}
