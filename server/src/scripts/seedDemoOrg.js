/**
 * AssetSphere — Idempotent Realistic Demonstration Data Seeder
 * ---------------------------------------------------------------------------
 * Creates ONE fictional multi-tenant demonstration organization:
 *   "Vertex Technologies Pvt. Ltd." (DEMO DATA, clearly flagged isDemoData: true)
 *
 * SAFETY GUARANTEES:
 *   - Refuses to run when NODE_ENV === 'production' unless ALLOW_DEMO_SEED=true
 *   - NEVER modifies, deletes, or overwrites the bootstrap SUPER_ADMIN account
 *   - NEVER deletes or overwrites genuine non-demo records
 *   - 100% deterministic UUIDs -> safe to re-run without duplicates
 *   - Clean removal via: node src/scripts/seedDemoOrg.js --cleanup
 *   - Passwords read strictly from gitignored server/.env (DEMO_ORG_PASSWORD)
 */
import crypto from 'crypto';
import '../config/env.js';
import { env } from '../config/env.js';
import { ROLES } from '../config/constants.js';
import { COLLECTIONS, closeMongo, connectMongo, getDb } from '../mongo/client.js';
import { ensureIndexes } from '../mongo/seed.js';
import { hashPassword } from '../utils/crypto.js';
import { logAudit } from '../utils/audit.js';

const DEMO_TAG = 'vertex-demo-v1';
const IS_CLEANUP = process.argv.includes('--cleanup');

if (env.isProduction && process.env.ALLOW_DEMO_SEED !== 'true') {
  console.error('Refusing to run demo seeder in production. Set ALLOW_DEMO_SEED=true to override.');
  process.exit(1);
}

function demoId(key) {
  const hash = crypto.createHash('sha256').update(`${DEMO_TAG}:${key}`).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

function daysAgoIso(days, hour = 9, minute = 30) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, minute, 0, 0);
  return d.toISOString();
}

function dateStrDaysAgo(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

async function cleanupDemo(db) {
  const filter = { demoTag: DEMO_TAG };
  const targetCols = [
    COLLECTIONS.NOTIFICATIONS,
    COLLECTIONS.TASKS,
    COLLECTIONS.SUPPORT_TICKETS,
    COLLECTIONS.MAINTENANCE,
    COLLECTIONS.LEAVES,
    COLLECTIONS.ATTENDANCE,
    COLLECTIONS.ASSET_ALLOCATIONS,
    COLLECTIONS.ASSETS,
    COLLECTIONS.EMPLOYEES,
    COLLECTIONS.INVITATIONS,
    COLLECTIONS.DESIGNATIONS,
    COLLECTIONS.DEPARTMENTS,
    COLLECTIONS.LOCATIONS,
    COLLECTIONS.SUBSCRIPTIONS,
    COLLECTIONS.USER_ROLES,
    COLLECTIONS.USERS,
    COLLECTIONS.ORGANIZATIONS,
  ];
  const counts = {};
  for (const col of targetCols) {
    const r = await db.collection(col).deleteMany(filter);
    counts[col] = r.deletedCount;
  }
  // Remove sessions owned by deleted demo user ids
  await db.collection(COLLECTIONS.SESSIONS).deleteMany({ organizationId: demoId('org') });
  await logAudit({
    actorName: 'Demo Seeder',
    actorRole: 'SYSTEM',
    action: 'DEMO_DATA_CLEANED',
    entityType: 'organization',
    entityId: demoId('org'),
    description: 'Removed Vertex Technologies demonstration records cleanly (genuine records & Super Admin untouched).',
    metadata: counts,
  });
  return counts;
}

async function seedDemo() {
  const db = await connectMongo();
  await ensureIndexes(db);

  if (IS_CLEANUP) {
    const removed = await cleanupDemo(db);
    console.log('Demo cleanup complete:', removed);
    await closeMongo();
    return;
  }

  const demoPassword = process.env.DEMO_ORG_PASSWORD;
  if (!demoPassword || demoPassword.length < 8) {
    console.error(
      'DEMO_ORG_PASSWORD is not configured in server/.env (8+ chars required). Add it locally without committing.'
    );
    await closeMongo();
    process.exit(1);
  }

  const now = new Date().toISOString();
  const orgId = demoId('org');
  const passwordHash = await hashPassword(demoPassword);

  const stamp = { isDemoData: true, demoTag: DEMO_TAG };

  // 1. Organization
  await db.collection(COLLECTIONS.ORGANIZATIONS).updateOne(
    { _id: orgId },
    {
      $setOnInsert: {
        _id: orgId,
        tenantCode: 'VTX-TECH',
        name: 'Vertex Technologies Pvt. Ltd.',
        slug: 'vertex-technologies-demo',
        email: 'contact@vertex-demo.example',
        industry: 'Information Technology & Software Development',
        companySize: '50-200',
        country: 'India',
        state: 'Gujarat',
        city: 'Ahmedabad',
        website: 'https://vertex-demo.example',
        contactNumber: '+91-00000-00100',
        plan: 'enterprise',
        status: 'active',
        createdAt: daysAgoIso(180),
        updatedAt: now,
        ...stamp,
      },
    },
    { upsert: true }
  );

  // 2. Subscription
  await db.collection(COLLECTIONS.SUBSCRIPTIONS).updateOne(
    { organizationId: orgId },
    {
      $setOnInsert: {
        _id: demoId('sub'),
        organizationId: orgId,
        plan: 'enterprise',
        status: 'active',
        seatLimit: 100,
        assetLimit: 250,
        storageQuotaMB: 10240,
        billingCycle: 'annual',
        startedAt: daysAgoIso(180),
        createdAt: daysAgoIso(180),
        updatedAt: now,
        isDeleted: false,
        ...stamp,
      },
    },
    { upsert: true }
  );

  // 3. Branches (3)
  const branchSpecs = [
    ['hq', 'Head Office', 'HQ-01', 'headquarters', 'Ahmedabad', 'Gujarat', 60],
    ['amd', 'Ahmedabad Branch', 'AMD-02', 'branch', 'Ahmedabad', 'Gujarat', 40],
    ['pnq', 'Pune Branch', 'PNQ-01', 'branch', 'Pune', 'Maharashtra', 45],
  ];
  const branches = {};
  for (const [key, name, branchCode, locationType, city, state, capacity] of branchSpecs) {
    const id = demoId(`branch:${key}`);
    branches[key] = id;
    await db.collection(COLLECTIONS.LOCATIONS).updateOne(
      { _id: id },
      {
        $setOnInsert: {
          _id: id,
          organizationId: orgId,
          name,
          branchCode,
          locationType,
          city,
          state,
          country: 'India',
          capacity,
          status: 'active',
          createdAt: daysAgoIso(175),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
  }

  // 4. Departments (7)
  const deptSpecs = [
    ['hr', 'Human Resources', 'HR', 'hq', 'Recruitment, people operations, attendance, and leave governance.'],
    ['it', 'Information Technology', 'IT', 'hq', 'IT infrastructure, device inventory, networking, and technical support.'],
    ['dev', 'Software Development', 'DEV', 'amd', 'Product engineering, APIs, cloud architecture, and delivery.'],
    ['fin', 'Finance and Accounts', 'FIN', 'hq', 'Accounting, budgets, procurement, and financial compliance.'],
    ['mkt', 'Marketing', 'MKT', 'pnq', 'Brand communications, product marketing, and customer growth.'],
    ['ops', 'Operations', 'OPS', 'pnq', 'Daily workplace coordination, vendor SLAs, and facility readiness.'],
    ['qa', 'Quality Assurance', 'QA', 'amd', 'Automated testing, release verification, and quality governance.'],
  ];
  const depts = {};
  for (const [key, name, code, branchKey, description] of deptSpecs) {
    const id = demoId(`dept:${key}`);
    depts[key] = id;
    await db.collection(COLLECTIONS.DEPARTMENTS).updateOne(
      { _id: id },
      {
        $setOnInsert: {
          _id: id,
          organizationId: orgId,
          locationId: branches[branchKey],
          name,
          code,
          description,
          status: 'active',
          createdAt: daysAgoIso(170),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
  }

  // 5. Designations (8)
  const designationTitles = [
    'Chief Executive Officer',
    'Operations Director',
    'HR Manager',
    'IT Asset Manager',
    'Engineering Manager',
    'Senior Software Engineer',
    'Software Engineer',
    'QA Engineer',
    'Finance Analyst',
    'Marketing Specialist',
    'Support Technician',
    'Compliance Auditor',
  ];
  for (const title of designationTitles) {
    const id = demoId(`desig:${title}`);
    await db.collection(COLLECTIONS.DESIGNATIONS).updateOne(
      { _id: id },
      {
        $setOnInsert: {
          _id: id,
          organizationId: orgId,
          title,
          status: 'active',
          createdAt: daysAgoIso(168),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
  }

  // 6. Seven Role-Test User Accounts (NEVER modifies SUPER_ADMIN)
  const roleDocs = await db.collection(COLLECTIONS.ROLES).find({}).toArray();
  const roleByCode = Object.fromEntries(roleDocs.map((r) => [r.code, r]));

  const roleUsers = [
    ['owner', 'Aarav Mehta', 'owner@vertex-demo.example', 'vertex.owner', ROLES.ORGANIZATION_OWNER, 'hq', 'ops', 'Chief Executive Officer'],
    ['admin', 'Neha Patel', 'admin@vertex-demo.example', 'vertex.admin', ROLES.ORGANIZATION_ADMIN, 'hq', 'ops', 'Operations Director'],
    ['hr', 'Priya Nair', 'hr@vertex-demo.example', 'vertex.hr', ROLES.HR_MANAGER, 'hq', 'hr', 'HR Manager'],
    ['it', 'Rohan Verma', 'it@vertex-demo.example', 'vertex.it', ROLES.IT_ASSET_MANAGER, 'hq', 'it', 'IT Asset Manager'],
    ['manager', 'Siddharth Joshi', 'manager@vertex-demo.example', 'vertex.manager', ROLES.DEPARTMENT_MANAGER, 'amd', 'dev', 'Engineering Manager'],
    ['employee', 'Riya Sharma', 'employee@vertex-demo.example', 'vertex.employee', ROLES.EMPLOYEE, 'amd', 'dev', 'Senior Software Engineer'],
    ['auditor', 'Kavita Desai', 'auditor@vertex-demo.example', 'vertex.auditor', ROLES.AUDITOR, 'hq', 'fin', 'Compliance Auditor'],
  ];

  const userIds = {};
  for (const [key, fullName, email, username, roleCode, bKey, dKey] of roleUsers) {
    const id = demoId(`user:${key}`);
    userIds[key] = id;
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: id },
      {
        $setOnInsert: {
          _id: id,
          organizationId: orgId,
          locationId: branches[bKey],
          departmentId: depts[dKey],
          accountType: 'organization',
          username,
          email,
          fullName,
          phoneNumber: `+91-00000-1000${Object.keys(userIds).length}`,
          passwordHash,
          status: 'active',
          emailVerified: true,
          mustChangePassword: false,
          failedLoginAttempts: 0,
          lockedUntil: null,
          createdAt: daysAgoIso(150),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
    const rDoc = roleByCode[roleCode];
    if (rDoc) {
      await db.collection(COLLECTIONS.USER_ROLES).updateOne(
        { userId: id, roleCode },
        {
          $setOnInsert: {
            _id: demoId(`ur:${key}`),
            userId: id,
            roleId: rDoc._id,
            roleCode,
            organizationId: orgId,
            assignedBy: userIds.owner || id,
            assignedAt: daysAgoIso(150),
            ...stamp,
          },
        },
        { upsert: true }
      );
    }
  }

  // 7. 35 Interconnected Fictional Employees
  const empRoster = [
    ['Aarav Mehta', 'owner@vertex-demo.example', 'Chief Executive Officer', 'hq', 'ops', userIds.owner, 'active'],
    ['Neha Patel', 'admin@vertex-demo.example', 'Operations Director', 'hq', 'ops', userIds.admin, 'active'],
    ['Priya Nair', 'hr@vertex-demo.example', 'HR Manager', 'hq', 'hr', userIds.hr, 'active'],
    ['Rohan Verma', 'it@vertex-demo.example', 'IT Asset Manager', 'hq', 'it', userIds.it, 'active'],
    ['Siddharth Joshi', 'manager@vertex-demo.example', 'Engineering Manager', 'amd', 'dev', userIds.manager, 'active'],
    ['Riya Sharma', 'employee@vertex-demo.example', 'Senior Software Engineer', 'amd', 'dev', userIds.employee, 'active'],
    ['Kavita Desai', 'auditor@vertex-demo.example', 'Compliance Auditor', 'hq', 'fin', userIds.auditor, 'active'],
    ['Ananya Kulkarni', 'ananya.k@vertex-demo.example', 'Software Engineer', 'amd', 'dev', null, 'active'],
    ['Vikram Rao', 'vikram.r@vertex-demo.example', 'Senior Software Engineer', 'amd', 'dev', null, 'active'],
    ['Devansh Shah', 'devansh.s@vertex-demo.example', 'Software Engineer', 'amd', 'dev', null, 'active'],
    ['Meera Iyer', 'meera.i@vertex-demo.example', 'Software Engineer', 'amd', 'dev', null, 'active'],
    ['Karan Malhotra', 'karan.m@vertex-demo.example', 'QA Engineer', 'amd', 'qa', null, 'active'],
    ['Sneha Gupta', 'sneha.g@vertex-demo.example', 'QA Engineer', 'amd', 'qa', null, 'active'],
    ['Harsh Trivedi', 'harsh.t@vertex-demo.example', 'QA Engineer', 'amd', 'qa', null, 'on_leave'],
    ['Pooja Bansal', 'pooja.b@vertex-demo.example', 'HR Manager', 'hq', 'hr', null, 'active'],
    ['Nikhil Jain', 'nikhil.j@vertex-demo.example', 'Operations Director', 'pnq', 'ops', null, 'active'],
    ['Tanvi Menon', 'tanvi.m@vertex-demo.example', 'Support Technician', 'hq', 'it', null, 'active'],
    ['Arjun Bhatt', 'arjun.b@vertex-demo.example', 'Support Technician', 'pnq', 'it', null, 'active'],
    ['Shreya Kapoor', 'shreya.k@vertex-demo.example', 'Finance Analyst', 'hq', 'fin', null, 'active'],
    ['Manish Agarwal', 'manish.a@vertex-demo.example', 'Finance Analyst', 'hq', 'fin', null, 'active'],
    ['Divya Saxena', 'divya.s@vertex-demo.example', 'Marketing Specialist', 'pnq', 'mkt', null, 'active'],
    ['Aditya Pandey', 'aditya.p@vertex-demo.example', 'Marketing Specialist', 'pnq', 'mkt', null, 'active'],
    ['Isha Chatterjee', 'isha.c@vertex-demo.example', 'Software Engineer', 'amd', 'dev', null, 'active'],
    ['Yash Parmar', 'yash.p@vertex-demo.example', 'Software Engineer', 'pnq', 'dev', null, 'active'],
    ['Nidhi Solanki', 'nidhi.s@vertex-demo.example', 'HR Manager', 'pnq', 'hr', null, 'active'],
    ['Kunal Joshi', 'kunal.j@vertex-demo.example', 'Support Technician', 'amd', 'it', null, 'active'],
    ['Bhavna Gohil', 'bhavna.g@vertex-demo.example', 'Finance Analyst', 'hq', 'fin', null, 'active'],
    ['Sagar Dave', 'sagar.d@vertex-demo.example', 'QA Engineer', 'pnq', 'qa', null, 'active'],
    ['Ritika Verma', 'ritika.v@vertex-demo.example', 'Marketing Specialist', 'pnq', 'mkt', null, 'active'],
    ['Omkar Patil', 'omkar.p@vertex-demo.example', 'Software Engineer', 'pnq', 'dev', null, 'active'],
    ['Mitali Shah', 'mitali.s@vertex-demo.example', 'Support Technician', 'hq', 'it', null, 'active'],
    ['Pranav Gokhale', 'pranav.g@vertex-demo.example', 'QA Engineer', 'amd', 'qa', null, 'active'],
    ['Zoya Khan', 'zoya.k@vertex-demo.example', 'Marketing Specialist', 'pnq', 'mkt', null, 'on_leave'],
    ['Darshan Modi', 'darshan.m@vertex-demo.example', 'Finance Analyst', 'hq', 'fin', null, 'active'],
    ['Aarti Menon', 'aarti.m@vertex-demo.example', 'Operations Director', 'pnq', 'ops', null, 'active'],
  ];

  const employees = [];
  for (let i = 0; i < empRoster.length; i += 1) {
    const [fullName, email, designation, bKey, dKey, linkedUserId, status] = empRoster[i];
    const id = demoId(`emp:${i + 1}`);
    const code = `VTX-${String(i + 1).padStart(3, '0')}`;
    const doc = {
      _id: id,
      organizationId: orgId,
      userId: linkedUserId || null,
      fullName,
      email,
      phoneNumber: `+91-00000-${String(20000 + i)}`,
      employeeCode: code,
      designation,
      departmentId: depts[dKey],
      locationId: branches[bKey],
      employmentType: i % 11 === 0 ? 'contract' : 'full_time',
      joinDate: dateStrDaysAgo(160 - (i % 90)),
      status,
      isDeleted: false,
      createdBy: userIds.hr,
      updatedBy: userIds.hr,
      createdAt: daysAgoIso(155 - (i % 60)),
      updatedAt: now,
      ...stamp,
    };
    employees.push(doc);
    await db.collection(COLLECTIONS.EMPLOYEES).updateOne({ _id: id }, { $setOnInsert: doc }, { upsert: true });
  }

  // 8. 46 Realistic Fictional IT Assets + 28 Allocations
  const categories = [
    ['Laptop', 'Dell Latitude 5440', 'Dell', 1250],
    ['Laptop', 'ThinkPad X1 Carbon Gen 11', 'Lenovo', 1750],
    ['Laptop', 'MacBook Pro 14 M3', 'Apple', 2100],
    ['Desktop', 'HP ProDesk 400 G9', 'HP', 980],
    ['Monitor', 'Dell UltraSharp 27 U2723QE', 'Dell', 540],
    ['Keyboard & Mouse', 'Logitech MX Keys Combo', 'Logitech', 180],
    ['Printer', 'HP LaserJet Pro M404dn', 'HP', 420],
    ['Server', 'Dell PowerEdge R450', 'Dell', 4200],
    ['Networking', 'Cisco Catalyst 2960X Switch', 'Cisco', 1650],
    ['Projector', 'Epson EB-X51 Conference', 'Epson', 690],
  ];

  const assets = [];
  for (let i = 0; i < 46; i += 1) {
    const [category, name, brand, value] = categories[i % categories.length];
    const id = demoId(`asset:${i + 1}`);
    const isAllocated = i < 28;
    const isMaint = i >= 28 && i < 33;
    const isRetired = i >= 43;
    const status = isAllocated ? 'allocated' : isMaint ? 'maintenance' : isRetired ? 'retired' : 'available';
    const emp = isAllocated ? employees[i % employees.length] : null;
    const bKey = emp ? (emp.locationId === branches.pnq ? 'pnq' : emp.locationId === branches.amd ? 'amd' : 'hq') : ['hq', 'amd', 'pnq'][i % 3];
    const dKey = emp ? Object.keys(depts).find((k) => depts[k] === emp.departmentId) || 'it' : 'it';

    const assetDoc = {
      _id: id,
      organizationId: orgId,
      name: `${name} #${String(i + 1).padStart(2, '0')}`,
      assetTag: `VTX-AST-${String(1001 + i)}`,
      category,
      brand,
      serialNumber: `DEMO-SN-${2026000 + i}`,
      locationId: branches[bKey],
      departmentId: depts[dKey],
      purchaseDate: dateStrDaysAgo(320 - (i % 150)),
      warrantyUntil: dateStrDaysAgo(-(180 + (i % 360))),
      value,
      status,
      assignedToEmployeeId: emp?._id || null,
      assignedToUserId: emp?.userId || null,
      assignedToName: emp?.fullName || null,
      isDeleted: false,
      createdBy: userIds.it,
      updatedBy: userIds.it,
      createdAt: daysAgoIso(140 - (i % 45)),
      updatedAt: now,
      ...stamp,
    };
    assets.push(assetDoc);
    await db.collection(COLLECTIONS.ASSETS).updateOne({ _id: id }, { $setOnInsert: assetDoc }, { upsert: true });

    if (emp) {
      await db.collection(COLLECTIONS.ASSET_ALLOCATIONS).updateOne(
        { _id: demoId(`alloc:${i + 1}`) },
        {
          $setOnInsert: {
            _id: demoId(`alloc:${i + 1}`),
            organizationId: orgId,
            assetId: id,
            assetName: assetDoc.name,
            assetTag: assetDoc.assetTag,
            employeeId: emp._id,
            assignedToUserId: emp.userId || null,
            assignedToName: emp.fullName,
            assignedToEmail: emp.email,
            notes: 'Demonstration handover record',
            allocatedAt: daysAgoIso(120 - (i % 40)),
            returnedAt: null,
            status: 'active',
            isDeleted: false,
            createdBy: userIds.it,
            updatedBy: userIds.it,
            createdAt: daysAgoIso(120 - (i % 40)),
            updatedAt: now,
            ...stamp,
          },
        },
        { upsert: true }
      );
    }
  }

  // 9. Attendance for Previous 30 Days (weekdays only, unique per userId + date)
  const attUsers = [
    [userIds.owner, 'Aarav Mehta', 'owner@vertex-demo.example'],
    [userIds.admin, 'Neha Patel', 'admin@vertex-demo.example'],
    [userIds.hr, 'Priya Nair', 'hr@vertex-demo.example'],
    [userIds.it, 'Rohan Verma', 'it@vertex-demo.example'],
    [userIds.manager, 'Siddharth Joshi', 'manager@vertex-demo.example'],
    [userIds.employee, 'Riya Sharma', 'employee@vertex-demo.example'],
    [userIds.auditor, 'Kavita Desai', 'auditor@vertex-demo.example'],
  ];
  let attCount = 0;
  for (let d = 1; d <= 30; d += 1) {
    const dt = new Date();
    dt.setUTCDate(dt.getUTCDate() - d);
    const day = dt.getUTCDay();
    if (day === 0 || day === 6) continue; // Skip weekends
    const dateStr = dt.toISOString().slice(0, 10);
    for (let u = 0; u < attUsers.length; u += 1) {
      const [uid, uName, uEmail] = attUsers[u];
      const isLate = (d + u) % 9 === 0;
      const doc = {
        _id: demoId(`att:${u}:${dateStr}`),
        organizationId: orgId,
        userId: uid,
        userName: uName,
        userEmail: uEmail,
        date: dateStr,
        checkInAt: daysAgoIso(d, isLate ? 10 : 9, isLate ? 18 : (u * 4) % 25),
        checkOutAt: daysAgoIso(d, 18, (u * 5) % 30),
        status: isLate ? 'late' : 'checked_out',
        notes: isLate ? 'Traffic delay (demo)' : null,
        isDeleted: false,
        createdBy: uid,
        updatedBy: uid,
        createdAt: daysAgoIso(d, 9, 0),
        updatedAt: daysAgoIso(d, 18, 0),
        ...stamp,
      };
      await db.collection(COLLECTIONS.ATTENDANCE).updateOne(
        { organizationId: orgId, userId: uid, date: dateStr },
        { $setOnInsert: doc },
        { upsert: true }
      );
      attCount += 1;
    }
  }

  // 10. Leave Requests (12)
  const leaveSpecs = [
    ['employee', 'Riya Sharma', 'employee@vertex-demo.example', 'annual', 12, 10, 'Family vacation', 'approved'],
    ['employee', 'Riya Sharma', 'employee@vertex-demo.example', 'sick', -2, -1, 'Dental appointment', 'pending'],
    ['manager', 'Siddharth Joshi', 'manager@vertex-demo.example', 'casual', 8, 8, 'Personal work', 'approved'],
    ['it', 'Rohan Verma', 'it@vertex-demo.example', 'sick', 5, 6, 'Seasonal fever', 'approved'],
    ['hr', 'Priya Nair', 'hr@vertex-demo.example', 'casual', -4, -3, 'Relative wedding', 'pending'],
    ['auditor', 'Kavita Desai', 'auditor@vertex-demo.example', 'annual', -7, -5, 'Annual break', 'pending'],
    ['admin', 'Neha Patel', 'admin@vertex-demo.example', 'unpaid', 18, 19, 'Conference travel', 'rejected'],
    ['employee', 'Riya Sharma', 'employee@vertex-demo.example', 'casual', 25, 25, 'Home relocation', 'approved'],
    ['it', 'Rohan Verma', 'it@vertex-demo.example', 'casual', -10, -10, 'Bank documentation', 'pending'],
    ['manager', 'Siddharth Joshi', 'manager@vertex-demo.example', 'annual', 22, 20, 'Short retreat', 'approved'],
    ['hr', 'Priya Nair', 'hr@vertex-demo.example', 'sick', 15, 15, 'Migraine rest day', 'approved'],
    ['auditor', 'Kavita Desai', 'auditor@vertex-demo.example', 'casual', 28, 28, 'Personal errand', 'rejected'],
  ];
  for (let i = 0; i < leaveSpecs.length; i += 1) {
    const [uKey, applicantName, applicantEmail, leaveType, startOff, endOff, reason, status] = leaveSpecs[i];
    await db.collection(COLLECTIONS.LEAVES).updateOne(
      { _id: demoId(`leave:${i + 1}`) },
      {
        $setOnInsert: {
          _id: demoId(`leave:${i + 1}`),
          organizationId: orgId,
          userId: userIds[uKey],
          applicantName,
          applicantEmail,
          leaveType,
          startDate: dateStrDaysAgo(startOff),
          endDate: dateStrDaysAgo(endOff),
          reason,
          status,
          decisionNote: status === 'approved' ? 'Approved per policy' : status === 'rejected' ? 'Release window conflict' : null,
          decidedBy: status !== 'pending' ? userIds.hr : null,
          decidedByName: status !== 'pending' ? 'Priya Nair' : null,
          decidedAt: status !== 'pending' ? daysAgoIso(2) : null,
          isDeleted: false,
          createdBy: userIds[uKey],
          updatedBy: userIds.hr,
          createdAt: daysAgoIso(20 - (i % 15)),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
  }

  // 11. Maintenance Records (12)
  const maintIssues = [
    ['Battery replacement required', 'high', 'open'],
    ['SSD health warning detected', 'critical', 'in_progress'],
    ['Keyboard backlight malfunction', 'medium', 'open'],
    ['Thermal fan cleaning', 'low', 'completed'],
    ['BIOS & security firmware update', 'medium', 'in_progress'],
    ['Paper jam roller replacement', 'medium', 'open'],
    ['Display flicker diagnostics', 'high', 'in_progress'],
    ['RAM upgrade to 32GB', 'low', 'completed'],
    ['Power adapter replacement', 'high', 'completed'],
    ['Network port packet loss test', 'critical', 'open'],
    ['Hinge calibration', 'medium', 'completed'],
    ['Projector lamp replacement', 'high', 'open'],
  ];
  for (let i = 0; i < maintIssues.length; i += 1) {
    const [title, priority, status] = maintIssues[i];
    const targetAsset = assets[28 + (i % 5)] || assets[i];
    await db.collection(COLLECTIONS.MAINTENANCE).updateOne(
      { _id: demoId(`maint:${i + 1}`) },
      {
        $setOnInsert: {
          _id: demoId(`maint:${i + 1}`),
          organizationId: orgId,
          title,
          assetId: targetAsset._id,
          assetTag: targetAsset.assetTag,
          priority,
          description: `Demonstration maintenance case for ${targetAsset.name}.`,
          reportedByName: 'Rohan Verma',
          status,
          isDeleted: false,
          createdBy: userIds.it,
          updatedBy: userIds.it,
          createdAt: daysAgoIso(18 - i),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
  }

  // 12. IT Support Tickets (18)
  const ticketSpecs = [
    ['Laptop not starting after sleep', 'Hardware', 'critical', 'open'],
    ['VPN drops intermittently on Pune network', 'Networking', 'high', 'in_progress'],
    ['Printer offline on 2nd floor', 'Hardware', 'medium', 'open'],
    ['Install Docker Desktop & Node LTS', 'Software', 'low', 'resolved'],
    ['Email access locked after travel', 'Access', 'high', 'resolved'],
    ['Slow build performance on workstation', 'Performance', 'medium', 'in_progress'],
    ['Headset microphone not detected', 'Hardware', 'low', 'open'],
    ['Request Figma seat upgrade', 'Software', 'low', 'open'],
    ['Conference room projector HDMI issue', 'Hardware', 'high', 'in_progress'],
    ['Wi-Fi certificate renewal needed', 'Networking', 'high', 'open'],
    ['Database read-only VPN access request', 'Access', 'medium', 'resolved'],
    ['Keyboard spacebar sticking', 'Hardware', 'low', 'resolved'],
    ['Outlook calendar sync stuck', 'Software', 'medium', 'open'],
    ['Monitor USB-C hub not charging laptop', 'Hardware', 'medium', 'in_progress'],
    ['SSL warning on internal staging app', 'Networking', 'critical', 'open'],
    ['Request IntelliJ license renewal', 'Software', 'low', 'resolved'],
    ['Two-factor reset for new phone', 'Access', 'high', 'resolved'],
    ['Slack desktop notifications delayed', 'Software', 'low', 'open'],
  ];
  for (let i = 0; i < ticketSpecs.length; i += 1) {
    const [subject, category, priority, status] = ticketSpecs[i];
    const reqUser = attUsers[i % attUsers.length];
    await db.collection(COLLECTIONS.SUPPORT_TICKETS).updateOne(
      { _id: demoId(`ticket:${i + 1}`) },
      {
        $setOnInsert: {
          _id: demoId(`ticket:${i + 1}`),
          organizationId: orgId,
          ticketCode: `VTX-TKT-${101 + i}`,
          subject,
          category,
          priority,
          description: `Demonstration support ticket raised for ${category.toLowerCase()} assistance.`,
          requesterName: reqUser[1],
          requesterEmail: reqUser[2],
          status,
          isDeleted: false,
          createdBy: reqUser[0],
          updatedBy: userIds.it,
          createdAt: daysAgoIso(19 - i),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
  }

  // 13. Tasks (12)
  const taskSpecs = [
    ['Complete Q4 IT asset custody audit', 'high', 'in_progress', userIds.employee, 'Riya Sharma'],
    ['Review onboarding checklist for Pune branch', 'medium', 'pending', userIds.hr, 'Priya Nair'],
    ['Patch firmware on Head Office switch', 'high', 'in_progress', userIds.it, 'Rohan Verma'],
    ['Prepare annual compliance evidence pack', 'high', 'pending', userIds.auditor, 'Kavita Desai'],
    ['Approve pending team leave requests', 'medium', 'pending', userIds.manager, 'Siddharth Joshi'],
    ['Verify laptop warranty renewals', 'low', 'completed', userIds.it, 'Rohan Verma'],
    ['Finalize Ahmedabad office seating update', 'low', 'completed', userIds.admin, 'Neha Patel'],
    ['Export department headcount report', 'medium', 'completed', userIds.hr, 'Priya Nair'],
    ['Replace conference room HDMI cable', 'medium', 'pending', userIds.it, 'Rohan Verma'],
    ['Submit sprint architecture notes', 'high', 'in_progress', userIds.employee, 'Riya Sharma'],
    ['Review backup restore test schedule', 'high', 'pending', userIds.admin, 'Neha Patel'],
    ['Update branch emergency contact sheet', 'low', 'completed', userIds.owner, 'Aarav Mehta'],
  ];
  for (let i = 0; i < taskSpecs.length; i += 1) {
    const [title, priority, status, assigneeId, assigneeName] = taskSpecs[i];
    await db.collection(COLLECTIONS.TASKS).updateOne(
      { _id: demoId(`task:${i + 1}`) },
      {
        $setOnInsert: {
          _id: demoId(`task:${i + 1}`),
          organizationId: orgId,
          title,
          description: 'Demonstration operational task linked to Vertex Technologies.',
          assignedToUserId: assigneeId,
          assignedToName: assigneeName,
          priority,
          dueDate: dateStrDaysAgo(-((i + 1) * 2)),
          status,
          isDeleted: false,
          createdBy: userIds.manager,
          updatedBy: userIds.manager,
          createdAt: daysAgoIso(12 - (i % 10)),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
  }

  // 14. Invitations (3 pending)
  const inviteSpecs = [
    ['new.hire.dev@vertex-demo.example', 'Krutika Mehta', ROLES.EMPLOYEE, 'VTX-DEMO-EMP1'],
    ['new.hr.exec@vertex-demo.example', 'Vivek Nair', ROLES.HR_MANAGER, 'VTX-DEMO-HR02'],
    ['new.qa.lead@vertex-demo.example', 'Tushar Rao', ROLES.DEPARTMENT_MANAGER, 'VTX-DEMO-QA03'],
  ];
  for (let i = 0; i < inviteSpecs.length; i += 1) {
    const [email, fullName, roleCode, inviteCode] = inviteSpecs[i];
    const rDoc = roleByCode[roleCode];
    if (!rDoc) continue;
    await db.collection(COLLECTIONS.INVITATIONS).updateOne(
      { _id: demoId(`inv:${i + 1}`) },
      {
        $setOnInsert: {
          _id: demoId(`inv:${i + 1}`),
          organizationId: orgId,
          email,
          fullName,
          roleId: rDoc._id,
          roleCode,
          inviteCode,
          tokenHash: crypto.createHash('sha256').update(`demo-tok-${inviteCode}`).digest('hex'),
          status: 'pending',
          invitedBy: userIds.admin,
          expiresAt: daysAgoIso(-14),
          createdAt: daysAgoIso(2),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
  }

  // 15. In-App Notifications
  const notifItems = [
    [userIds.hr, 'Pending Leave Requests', '4 leave requests are awaiting HR review.', 'warning'],
    [userIds.it, 'Critical Maintenance Alert', 'SSD health warning and network packet loss need attention.', 'error'],
    [userIds.owner, 'Vertex Technologies Demo Ready', 'Demonstration data seeded cleanly in MongoDB.', 'success'],
    [userIds.employee, 'Asset Custody Verified', 'Laptop VTX-AST-1006 is assigned to your profile.', 'info'],
    [userIds.manager, 'Team Task In Progress', 'Q4 IT asset custody audit is underway.', 'info'],
  ];
  for (let i = 0; i < notifItems.length; i += 1) {
    const [uid, title, message, type] = notifItems[i];
    await db.collection(COLLECTIONS.NOTIFICATIONS).updateOne(
      { _id: demoId(`notif:${i + 1}`) },
      {
        $setOnInsert: {
          _id: demoId(`notif:${i + 1}`),
          userId: uid,
          organizationId: orgId,
          title,
          message,
          type,
          category: 'operations',
          read: false,
          readAt: null,
          status: 'active',
          isDeleted: false,
          createdBy: userIds.owner,
          createdAt: daysAgoIso(1),
          updatedAt: now,
          ...stamp,
        },
      },
      { upsert: true }
    );
  }

  await logAudit({
    organizationId: orgId,
    actorName: 'Demo Seeder',
    actorRole: 'SYSTEM',
    action: 'DEMO_DATA_SEEDED',
    entityType: 'organization',
    entityId: orgId,
    description: `Seeded fictional demonstration org "Vertex Technologies Pvt. Ltd." (3 branches, 7 depts, 35 employees, 7 role accounts, 46 assets, ${attCount} attendance logs, 12 leaves, 12 maintenance, 18 tickets, 12 tasks).`,
  });

  console.log('\n=== Vertex Technologies Demo Seed Complete ===');
  console.log(
    JSON.stringify(
      {
        organization: 'Vertex Technologies Pvt. Ltd. (VTX-TECH)',
        branches: branchSpecs.length,
        departments: deptSpecs.length,
        designations: designationTitles.length,
        roleUserAccounts: roleUsers.length,
        employees: empRoster.length,
        assets: assets.length,
        activeAllocations: 28,
        attendanceLogs: attCount,
        leaves: leaveSpecs.length,
        maintenance: maintIssues.length,
        supportTickets: ticketSpecs.length,
        tasks: taskSpecs.length,
        invitations: inviteSpecs.length,
        notifications: notifItems.length,
      },
      null,
      2
    )
  );
  await closeMongo();
}

seedDemo().catch(async (err) => {
  console.error('Demo seed failed:', err);
  await closeMongo();
  process.exit(1);
});
