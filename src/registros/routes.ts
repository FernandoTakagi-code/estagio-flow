import { Router } from 'express';
import * as controller from './controller.js';
import * as assessment from '../avaliacao/controller.js';

export function createRecordsRouter(options: { requireScheduledRecords?: boolean } = {}) {
  const router = Router();
  router.get('/painel', controller.panel);
  router.get('/acompanhamento', assessment.monitoring);
  router.get('/fichas/:id/avaliacao', assessment.read);
  router.post('/fichas/:id/avaliacao', assessment.publish);
  router.post('/registros/aprovar', controller.approve);
  router.post('/registros/:id/reabrir', controller.reopen);
  router.get('/registros/:id/aprovacoes', controller.approvals);
  router.get('/alunos/:id/horas', controller.hours);
  router.get('/fichas', controller.sheets);
  router.get('/fichas/:id', controller.sheet);
  router.post('/fichas/:id/fechar', controller.closeSheet);
  router.post('/registros', (req, res, next) => {
    if (options.requireScheduledRecords && !req.body?.sessaoId) {
      res.status(400).json({ erro: 'Abra a sessão no cronograma para registrar a atividade após a chamada.' });
      return;
    }
    next();
  }, controller.create);
  router.get('/registros', controller.list);
  router.get('/registros/:id', controller.find);
  router.get('/registros/:id/historico', controller.history);
  router.put('/registros/:id', controller.edit);
  router.post('/registros/:id/enviar', controller.send);
  router.post('/registros/:id/devolver', controller.returnRecord);
  router.post('/registros/:id/cancelar', controller.cancel);
  return router;
}
