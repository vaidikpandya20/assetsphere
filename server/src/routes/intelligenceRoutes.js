import { Router } from 'express';
import { COLLECTIONS, getDb, recordDbOperation } from '../mongo/client.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

const ACTIVE = { isDeleted: { $ne: true } };

/**
 * GET /api/v1/intelligence/graph
 * Builds the live Organization Relationship Graph & Digital Twin dataset
 * strictly from real MongoDB documents (ZERO invented relationships).
 */
router.get(
  '/graph',
  asyncHandler(async (req, res) => {
    const isSuper = req.auth.user.isSuperAdmin;
    const orgId = isSuper ? req.query.organizationId || null : req.auth.user.organizationId;

    if (!isSuper && !orgId) {
      return res.json({
        noOrganization: true,
        scope: 'none',
        nodes: [],
        edges: [],
        summary: { totalNodes: 0, totalEdges: 0, riskCount: 0, byType: {} },
        syncedAt: new Date().toISOString(),
      });
    }

    const db = getDb();
    const tenantMatch = orgId ? { organizationId: orgId } : {};
    const orgMatch = orgId ? { _id: orgId } : {};
    const activeTenant = { ...tenantMatch, ...ACTIVE };

    const [orgs, branches, departments, employees, assets, allocations, maintenance, tickets, tasks] =
      await Promise.all([
        db.collection(COLLECTIONS.ORGANIZATIONS).find(orgMatch).toArray(),
        db.collection(COLLECTIONS.LOCATIONS).find(tenantMatch).toArray(),
        db.collection(COLLECTIONS.DEPARTMENTS).find(tenantMatch).toArray(),
        db.collection(COLLECTIONS.EMPLOYEES).find(activeTenant).toArray(),
        db.collection(COLLECTIONS.ASSETS).find(activeTenant).toArray(),
        db.collection(COLLECTIONS.ASSET_ALLOCATIONS).find({ ...tenantMatch, status: 'active' }).toArray(),
        db.collection(COLLECTIONS.MAINTENANCE).find(activeTenant).toArray(),
        db.collection(COLLECTIONS.SUPPORT_TICKETS).find(activeTenant).toArray(),
        db.collection(COLLECTIONS.TASKS).find(activeTenant).toArray(),
      ]);

    recordDbOperation();

    const nodes = [];
    const edges = [];
    const nodeIds = new Set();

    const addNode = (node) => {
      if (nodeIds.has(node.id)) return;
      nodeIds.add(node.id);
      nodes.push(node);
    };

    const addEdge = (source, target, relation, label = '') => {
      if (!nodeIds.has(source) || !nodeIds.has(target) || source === target) return;
      edges.push({
        id: `${source}__${relation}__${target}`,
        source,
        target,
        relation,
        label: label || relation,
      });
    };

    for (const o of orgs) {
      addNode({
        id: `org:${o._id}`,
        entityId: o._id,
        type: 'organization',
        label: o.name,
        subtitle: o.tenantCode || o.plan || 'Organization',
        status: o.status || 'active',
        risk: o.status === 'suspended' ? 'high' : 'low',
        organizationId: o._id,
        branchId: null,
        departmentId: null,
        meta: { city: o.city, country: o.country, plan: o.plan },
      });
    }

    for (const b of branches) {
      addNode({
        id: `branch:${b._id}`,
        entityId: b._id,
        type: 'branch',
        label: b.name,
        subtitle: [b.branchCode, b.city].filter(Boolean).join(' · ') || 'Branch',
        status: b.status || 'active',
        risk: 'low',
        organizationId: b.organizationId,
        branchId: b._id,
        departmentId: null,
        meta: { city: b.city, country: b.country, locationType: b.locationType },
      });
      addEdge(`org:${b.organizationId}`, `branch:${b._id}`, 'has_branch', 'Branch');
    }

    for (const d of departments) {
      addNode({
        id: `dept:${d._id}`,
        entityId: d._id,
        type: 'department',
        label: d.name,
        subtitle: d.code || 'Department',
        status: d.status || 'active',
        risk: 'low',
        organizationId: d.organizationId,
        branchId: d.locationId || null,
        departmentId: d._id,
        meta: { code: d.code, description: d.description },
      });
      if (d.locationId) addEdge(`branch:${d.locationId}`, `dept:${d._id}`, 'houses_dept', 'Houses');
      else addEdge(`org:${d.organizationId}`, `dept:${d._id}`, 'has_dept', 'Department');
    }

    for (const e of employees) {
      addNode({
        id: `emp:${e._id}`,
        entityId: e._id,
        type: 'employee',
        label: e.fullName,
        subtitle: e.designation || e.employeeCode || 'Employee',
        status: e.status || 'active',
        risk: e.status === 'on_leave' ? 'medium' : 'low',
        organizationId: e.organizationId,
        branchId: e.locationId || null,
        departmentId: e.departmentId || null,
        meta: { email: e.email, employeeCode: e.employeeCode, designation: e.designation },
      });
      if (e.departmentId) addEdge(`dept:${e.departmentId}`, `emp:${e._id}`, 'employs', 'Member');
      else if (e.locationId) addEdge(`branch:${e.locationId}`, `emp:${e._id}`, 'located_at', 'Stationed');
      else addEdge(`org:${e.organizationId}`, `emp:${e._id}`, 'employs', 'Employee');
    }

    for (const a of assets) {
      const risk = a.status === 'maintenance' ? 'high' : a.status === 'retired' ? 'medium' : 'low';
      addNode({
        id: `asset:${a._id}`,
        entityId: a._id,
        type: 'asset',
        label: a.name,
        subtitle: `${a.assetTag} · ${a.category}`,
        status: a.status || 'available',
        risk,
        organizationId: a.organizationId,
        branchId: a.locationId || null,
        departmentId: a.departmentId || null,
        meta: { assetTag: a.assetTag, category: a.category, brand: a.brand, value: a.value },
      });
      if (a.departmentId) addEdge(`dept:${a.departmentId}`, `asset:${a._id}`, 'owns_asset', 'Asset');
      else if (a.locationId) addEdge(`branch:${a.locationId}`, `asset:${a._id}`, 'stores_asset', 'Stored');
      else addEdge(`org:${a.organizationId}`, `asset:${a._id}`, 'owns_asset', 'Asset');
    }

    for (const al of allocations) {
      addEdge(`emp:${al.employeeId}`, `asset:${al.assetId}`, 'assigned_asset', 'Allocated');
    }

    for (const m of maintenance) {
      const isOpen = m.status !== 'completed' && m.status !== 'closed';
      addNode({
        id: `maint:${m._id}`,
        entityId: m._id,
        type: 'maintenance',
        label: m.title,
        subtitle: `${m.priority} · ${m.status}`,
        status: m.status,
        risk: isOpen && (m.priority === 'critical' || m.priority === 'high') ? 'high' : isOpen ? 'medium' : 'low',
        organizationId: m.organizationId,
        branchId: null,
        departmentId: null,
        meta: { priority: m.priority, assetTag: m.assetTag },
      });
      if (m.assetId) addEdge(`asset:${m.assetId}`, `maint:${m._id}`, 'requires_maintenance', 'Maintenance');
      else addEdge(`org:${m.organizationId}`, `maint:${m._id}`, 'maintenance_item', 'Maintenance');
    }

    for (const t of tickets) {
      const isOpen = t.status !== 'resolved' && t.status !== 'closed';
      addNode({
        id: `ticket:${t._id}`,
        entityId: t._id,
        type: 'ticket',
        label: `${t.ticketCode}: ${t.subject}`,
        subtitle: `${t.priority} · ${t.status}`,
        status: t.status,
        risk: isOpen && (t.priority === 'critical' || t.priority === 'high') ? 'high' : isOpen ? 'medium' : 'low',
        organizationId: t.organizationId,
        branchId: null,
        departmentId: null,
        meta: { requester: t.requesterName, category: t.category, priority: t.priority },
      });
      // Link ticket to matching employee by email if present
      const matchedEmp = employees.find((e) => e.email === t.requesterEmail);
      if (matchedEmp) addEdge(`emp:${matchedEmp._id}`, `ticket:${t._id}`, 'raised_ticket', 'Raised');
      else addEdge(`org:${t.organizationId}`, `ticket:${t._id}`, 'support_ticket', 'Ticket');
    }

    for (const tk of tasks) {
      addNode({
        id: `task:${tk._id}`,
        entityId: tk._id,
        type: 'task',
        label: tk.title,
        subtitle: `${tk.priority} · ${tk.status}`,
        status: tk.status,
        risk: tk.status !== 'completed' && tk.priority === 'high' ? 'medium' : 'low',
        organizationId: tk.organizationId,
        branchId: null,
        departmentId: null,
        meta: { assignee: tk.assignedToName, dueDate: tk.dueDate },
      });
      const matchedEmp = employees.find((e) => e.userId && e.userId === tk.assignedToUserId);
      if (matchedEmp) addEdge(`emp:${matchedEmp._id}`, `task:${tk._id}`, 'assigned_task', 'Assigned');
      else addEdge(`org:${tk.organizationId}`, `task:${tk._id}`, 'has_task', 'Task');
    }

    const byType = {};
    let riskCount = 0;
    for (const n of nodes) {
      byType[n.type] = (byType[n.type] || 0) + 1;
      if (n.risk === 'high') riskCount += 1;
    }

    return res.json({
      noOrganization: false,
      scope: isSuper && !orgId ? 'platform' : 'organization',
      organizationId: orgId,
      dataSource: 'mongodb_live',
      nodes,
      edges,
      summary: {
        totalNodes: nodes.length,
        totalEdges: edges.length,
        riskCount,
        byType,
      },
      syncedAt: new Date().toISOString(),
    });
  })
);

export default router;
