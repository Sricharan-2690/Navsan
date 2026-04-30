/// <reference types="node" />
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';

async function testCallback() {
  const filePath = path.join(process.cwd(), 'AntigravityFiles', 'stage2returns.json');
  const payloadStr = fs.readFileSync(filePath, 'utf-8');
  let payload = JSON.parse(payloadStr);

  // Note: we need a valid processing_uuid that exists in redis if we want to hit the real endpoint,
  // OR we can just hit it and see if it fails on processing_uuid validation.
  console.log('Sending payload to webhook...');
  try {
    const res = await axios.post('http://localhost:3000/v1/internal/callback', {
      ...payload,
      stage: 2,
      processing_uuid: '00000000-0000-0000-0000-000000000000' // Mock uuid
    }, {
      headers: {
        'x-internal-secret': process.env.INTERNAL_SECRET || 'secret123'
      }
    });
    console.log('Success:', res.data);
  } catch (err: any) {
    if (err.response) {
      console.error('Error:', err.response.data);
    } else {
      console.error('Network Error:', err.message);
    }
  }
}

testCallback();
