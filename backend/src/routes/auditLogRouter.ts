import { Router } from "express";
import { AuditController } from "../controllers/auditController.ts";
import { requireAuditAdmin } from "../middleware/auditAuthorizationMiddleware.ts";

const auditLogRouter = Router();
const auditController = new AuditController();

auditLogRouter.get("/:id", requireAuditAdmin, (req, res) => {
  // #swagger.parameters['id'] = { in: 'path', required: true, type: 'integer', description: 'AUDIT_LOGS entry ID' }
  // #swagger.responses[200] = { description: 'Audit log detail' }
  // #swagger.responses[400] = { description: 'Invalid audit log ID' }
  // #swagger.responses[404] = { description: 'Audit log not found' }
  // #swagger.responses[403] = { description: 'Administrator access required' }
  return auditController.getAuditLogById(req, res);
});

auditLogRouter.get("/", requireAuditAdmin, (req, res) => {
  // #swagger.parameters['page'] = { in: 'query', type: 'integer', description: 'Page number (default: 1)' }
  // #swagger.parameters['pageSize'] = { in: 'query', type: 'integer', description: 'Items per page (default: 20, min: 1, max: 100)' }
  // #swagger.parameters['action'] = { in: 'query', type: 'string' }
  // #swagger.parameters['targetTable'] = { in: 'query', type: 'string' }
  // #swagger.parameters['targetId'] = { in: 'query', type: 'integer' }
  // #swagger.parameters['userId'] = { in: 'query', type: 'integer' }
  // #swagger.parameters['from'] = { in: 'query', type: 'string', description: 'Start date (YYYY-MM-DD)' }
  // #swagger.parameters['to'] = { in: 'query', type: 'string', description: 'End date (YYYY-MM-DD)' }
  // #swagger.responses[200] = { description: 'Filtered audit logs' }
  // #swagger.responses[400] = { description: 'Invalid query parameters' }
  // #swagger.responses[403] = { description: 'Administrator access required' }
  return auditController.getAuditLogs(req, res);
});

export { auditLogRouter };
