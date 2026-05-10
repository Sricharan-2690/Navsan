import { FastifyRequest, FastifyReply } from 'fastify';
import jwt, { JwtHeader, SigningKeyCallback } from 'jsonwebtoken';
import jwksClient from 'jwks-rsa';
import { envConfig } from '../config/env.js';
import { db } from '../db/knex.js';

const client = jwksClient({
  jwksUri: envConfig.ENTRA_JWKS_URI,
  cache: true,
  rateLimit: true,
});

function getKey(header: JwtHeader, callback: SigningKeyCallback) {
  client.getSigningKey(header.kid, function (err, key) {
    if (err) {
      return callback(err);
    }
    const signingKey = key?.getPublicKey();
    callback(null, signingKey);
  });
}

export async function authGuard(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const authHeader = request.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    if (envConfig.ALLOW_DEV_AUTH) {
      // Mock user in dev mode when auth is not passed
      request.user = {
        id: '33333333-3333-3333-3333-333333333333', // Navsan Admin UUID from seed.sql
        email: 'admin@navsan.com',
        role: 'recruiter',
      };
      // Fire-and-forget last_login update even in dev mode
      setImmediate(() => {
        db('users')
          .where({ id: '33333333-3333-3333-3333-333333333333' })
          .update({ last_login: db.fn.now() })
          .catch(() => {}); // silently ignore errors
      });
      return;
    }
    return reply.status(401).send({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.split(' ')[1];

  // Developer easy bypass
  if (envConfig.ALLOW_DEV_AUTH && token === 'super-test') {
    request.user = {
      id: '33333333-3333-3333-3333-333333333330',
      email: 'platform.admin@talentbridge.local',
      role: 'super_admin',
    };
    return;
  }

  if (envConfig.ALLOW_DEV_AUTH && token === 'test') {
    request.user = {
      id: '33333333-3333-3333-3333-333333333331', // Mock admin ID matching seed data
      email: 'admin@navsan.com',
      role: 'recruiter',
    };
    return;
  }

  try {
    const decoded = await new Promise<any>((resolve, reject) => {
      jwt.verify(
        token, 
        getKey, 
        { 
          algorithms: ['RS256'],
          audience: 'talent-bridge-api',
          // Optionally enforce issuer if ENTRA_AUTHORITY is set and format matches
          // issuer: envConfig.ENTRA_AUTHORITY 
        }, 
        (err, payload) => {
          if (err) return reject(err);
          resolve(payload);
        }
      );
    });

    const userId = decoded.oid || decoded.sub;

    request.user = {
      id: userId,
      email: decoded.preferred_username || decoded.email,
      role: decoded.roles?.[0] || 'user',
    };

    // Fire-and-forget last_login update
    setImmediate(() => {
      db('users')
        .where({ id: userId })
        .update({ last_login: db.fn.now() })
        .catch(() => {});
    });

  } catch (error) {
    if (envConfig.ALLOW_DEV_AUTH) {
      request.log.info('JWT verification failed, but bypassing for development mode.');
      request.user = {
        id: '33333333-3333-3333-3333-333333333331', // Mock admin ID
        email: 'admin@navsan.com',
        role: 'recruiter',
      };
      return;
    }
    request.log.error(error, 'JWT verification failed');
    return reply.status(401).send({ error: 'Invalid Token' });
  }
}

// Sets request.user only on a valid Bearer; never rejects, no dev mock on missing header.
export async function optionalAuthGuard(request: FastifyRequest): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return;
  }

  const token = authHeader.split(' ')[1];

  if (envConfig.ALLOW_DEV_AUTH && token === 'super-test') {
    request.user = {
      id: '33333333-3333-3333-3333-333333333330',
      email: 'platform.admin@talentbridge.local',
      role: 'super_admin',
    };
    return;
  }

  if (envConfig.ALLOW_DEV_AUTH && token === 'test') {
    request.user = {
      id: '33333333-3333-3333-3333-333333333331',
      email: 'admin@navsan.com',
      role: 'recruiter',
    };
    return;
  }

  try {
    const decoded = await new Promise<any>((resolve, reject) => {
      jwt.verify(
        token,
        getKey,
        {
          algorithms: ['RS256'],
          audience: 'talent-bridge-api',
        },
        (err, payload) => {
          if (err) return reject(err);
          resolve(payload);
        }
      );
    });

    const userId = decoded.oid || decoded.sub;
    request.user = {
      id: userId,
      email: decoded.preferred_username || decoded.email,
      role: decoded.roles?.[0] || 'user',
    };
  } catch (error) {
    request.log.warn({ err: (error as Error)?.message }, 'optionalAuthGuard: invalid bearer ignored');
  }
}

