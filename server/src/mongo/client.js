import crypto from 'crypto';
import { MongoClient } from 'mongodb';
import { env } from '../config/env.js';

let client = null;
let dbInstance = null;
let reconnectTimer = null;
let isConnecting = false;

/**
 * Canonical AssetSphere MongoDB Collections (19 logical models, zero duplicates)
 * Reuses existing `organization_locations` (branches), `audit_logs`,
 * `platform_settings` (systemSettings), and `database_backups` (backups).
 */
export const COLLECTIONS = {
  ORGANIZATIONS: 'organizations',
  LOCATIONS: 'organization_locations', // branches & locations
  DEPARTMENTS: 'departments',
  DESIGNATIONS: 'designations',
  USERS: 'users',
  ROLES: 'roles',
  PERMISSIONS: 'permissions',
  USER_ROLES: 'user_roles',
  INVITATIONS: 'invitations',
  SESSIONS: 'authentication_sessions',
  AUDIT_LOGS: 'audit_logs',
  PLATFORM_SETTINGS: 'platform_settings',
  BACKUPS: 'database_backups',
  PERMISSION_HISTORY: 'permission_history',
  // Operational business collections
  EMPLOYEES: 'employees',
  ASSETS: 'assets',
  ASSET_ALLOCATIONS: 'assetAllocations',
  ATTENDANCE: 'attendance',
  LEAVES: 'leaves',
  MAINTENANCE: 'maintenance',
  SUPPORT_TICKETS: 'supportTickets',
  TASKS: 'tasks',
  NOTIFICATIONS: 'notifications',
  SUBSCRIPTIONS: 'subscriptions',
};

// Live runtime database health telemetry (never exposes URI/credentials)
const telemetry = {
  status: 'disconnected', // 'connected' | 'connecting' | 'reconnecting' | 'disconnected'
  connectedAt: null,
  lastConnectedAt: null,
  lastDisconnectedAt: null,
  lastOperationAt: null,
  reconnectAttempts: 0,
  recentErrors: [], // ring buffer (max 25)
};

function pushDbError(context, message) {
  telemetry.recentErrors.unshift({
    id: crypto.randomUUID(),
    context,
    message: String(message || 'Unknown database error').slice(0, 300),
    timestamp: new Date().toISOString(),
  });
  if (telemetry.recentErrors.length > 25) {
    telemetry.recentErrors.length = 25;
  }
}

export function recordDbOperation() {
  telemetry.lastOperationAt = new Date().toISOString();
}

export function recordDbError(context, err) {
  pushDbError(context, err?.message || err);
}

export function getDbTelemetry() {
  const uptimeSeconds =
    telemetry.status === 'connected' && telemetry.connectedAt
      ? Math.max(0, Math.floor((Date.now() - new Date(telemetry.connectedAt).getTime()) / 1000))
      : 0;

  return {
    status: telemetry.status,
    connected: telemetry.status === 'connected' && Boolean(dbInstance),
    databaseName: env.MONGODB_DB_NAME,
    connectionUptimeSeconds: uptimeSeconds,
    lastConnectedAt: telemetry.lastConnectedAt,
    lastDisconnectedAt: telemetry.lastDisconnectedAt,
    lastOperationAt: telemetry.lastOperationAt,
    reconnectAttempts: telemetry.reconnectAttempts,
    recentErrors: telemetry.recentErrors,
  };
}

function scheduleReconnect() {
  if (reconnectTimer || isConnecting) return;
  telemetry.status = 'reconnecting';
  telemetry.reconnectAttempts += 1;
  const delayMs = Math.min(30000, 1000 * Math.pow(2, Math.min(telemetry.reconnectAttempts - 1, 5)));
  console.warn(
    `[MongoDB] Reconnection attempt #${telemetry.reconnectAttempts} scheduled in ${delayMs}ms...`
  );
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    try {
      await connectMongo();
      console.log(`[MongoDB] Reconnected successfully to "${env.MONGODB_DB_NAME}".`);
    } catch (err) {
      pushDbError('reconnect', err.message);
      scheduleReconnect();
    }
  }, delayMs);
}

export function newId() {
  return crypto.randomUUID();
}

export async function connectMongo() {
  if (dbInstance && telemetry.status === 'connected') return dbInstance;
  if (isConnecting) {
    await new Promise((r) => setTimeout(r, 250));
    if (dbInstance) return dbInstance;
  }

  isConnecting = true;
  telemetry.status = telemetry.reconnectAttempts > 0 ? 'reconnecting' : 'connecting';

  try {
    if (client) {
      await client.close().catch(() => {});
    }
    client = new MongoClient(env.MONGODB_URI, {
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 30000,
      retryWrites: true,
    });

    client.on('serverHeartbeatFailed', (ev) => {
      pushDbError('heartbeat', ev?.failure?.message || 'Heartbeat failed');
      if (telemetry.status === 'connected') {
        telemetry.status = 'reconnecting';
        telemetry.connectedAt = null;
        telemetry.lastDisconnectedAt = new Date().toISOString();
      }
    });

    client.on('serverHeartbeatSucceeded', () => {
      if (telemetry.status !== 'connected' && dbInstance) {
        const now = new Date().toISOString();
        telemetry.status = 'connected';
        telemetry.connectedAt = now;
        telemetry.lastConnectedAt = now;
      }
    });

    client.on('close', () => {
      if (telemetry.status === 'connected') {
        telemetry.status = 'disconnected';
        telemetry.connectedAt = null;
        telemetry.lastDisconnectedAt = new Date().toISOString();
      }
    });

    await client.connect();
    await client.db(env.MONGODB_DB_NAME).command({ ping: 1 });

    const now = new Date().toISOString();
    dbInstance = client.db(env.MONGODB_DB_NAME);
    telemetry.status = 'connected';
    telemetry.connectedAt = now;
    telemetry.lastConnectedAt = now;
    telemetry.lastOperationAt = now;
    telemetry.reconnectAttempts = 0;

    return dbInstance;
  } catch (err) {
    dbInstance = null;
    telemetry.status = 'disconnected';
    telemetry.connectedAt = null;
    telemetry.lastDisconnectedAt = new Date().toISOString();
    pushDbError('connect', err.message);
    scheduleReconnect();
    throw err;
  } finally {
    isConnecting = false;
  }
}

export function getDb() {
  if (!dbInstance || telemetry.status !== 'connected') {
    const err = new Error('Database is temporarily unavailable. Reconnecting automatically...');
    err.status = 503;
    err.code = 'DB_UNAVAILABLE';
    throw err;
  }
  return dbInstance;
}

export function getClient() {
  return client;
}

export async function pingMongo() {
  const db = getDb();
  const started = Date.now();
  try {
    await db.command({ ping: 1 });
    recordDbOperation();
    return {
      connected: true,
      database: db.databaseName,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    telemetry.status = 'disconnected';
    telemetry.connectedAt = null;
    telemetry.lastDisconnectedAt = new Date().toISOString();
    pushDbError('ping', err.message);
    scheduleReconnect();
    throw err;
  }
}

export async function closeMongo() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (client) {
    await client.close().catch(() => {});
    client = null;
    dbInstance = null;
    telemetry.status = 'disconnected';
    telemetry.connectedAt = null;
  }
}

export function isMongoConnected() {
  return Boolean(dbInstance) && telemetry.status === 'connected';
}
