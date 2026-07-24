process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'elvera_test';
process.env.JWT_ACCESS_SECRET = 'x';
process.env.JWT_REFRESH_SECRET = 'x';
process.env.COOKIE_SECRET = 'x';
process.env.MASTER_ENCRYPTION_KEY = 'x';
const { ulid } = await import('ulid');
const { db } = await import('./src/db/models/index.js');
const { sequelize } = await import('./src/db/connection.js');
const { redis } = await import('./src/lib/redis.js');
const { createCampaignWorker } = await import('./src/queues/campaign.worker.js');
const { enqueueCampaignPrepare } = await import('./src/queues/campaign.queue.js');

await redis.flushdb();
const wsId = ulid();
await db.Workspace.create({ id: wsId, name: 'WS', slug: 'ws-' + Date.now() });
for (const e of ['a@x.com', 'b@x.com', 'c@x.com'])
  await db.Customer.create({ workspace_id: wsId, name: 'N ' + e, email: e, marketing_consent: true });
const c = await db.Campaign.create({
  workspace_id: wsId,
  name: 'Q',
  channel: 'email',
  subject: 'Hi {{first_name}}',
  body: 'Body to {{store_name}}',
  status: 'draft',
});

const worker = createCampaignWorker();
await worker.waitUntilReady();
await enqueueCampaignPrepare({ workspace_id: wsId, campaign_id: c.id });

// poll until campaign is sent
let camp;
for (let i = 0; i < 40; i++) {
  await new Promise((r) => setTimeout(r, 250));
  camp = await db.Campaign.findByPk(c.id);
  if (camp.status === 'sent') break;
}
const sends = await db.CampaignSend.findAll({ where: { campaign_id: c.id }, raw: true });
console.log('RESULT', {
  status: camp.status,
  recipients: camp.recipients_count,
  sent: camp.sent_count,
  failed: camp.failed_count,
});
console.log(
  'SEND_STATUSES',
  sends
    .map((s) => s.status)
    .sort()
    .join(','),
  'mids_present',
  sends.every((s) => !!s.provider_message_id),
);

await worker.close();
await sequelize.query('DELETE FROM campaign_sends');
await sequelize.query('DELETE FROM campaigns');
await sequelize.query('DELETE FROM customers');
await sequelize.query('DELETE FROM workspaces WHERE id=?', { replacements: [wsId] });
await redis.flushdb();
await sequelize.close();
await redis.quit();
