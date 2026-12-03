'use strict';
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'); const path=require('node:path'); const crypto=require('node:crypto');
function createStore(file,keyHex){
 if(!/^[a-f0-9]{64}$/i.test(keyHex)) throw Error('DATA_KEY_HEX must be 64 hex characters.');
 fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
 const db=new DatabaseSync(file); try{fs.chmodSync(file,0o600);}catch{}
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,status TEXT NOT NULL DEFAULT 'active',profile TEXT NOT NULL,profile_rev INTEGER DEFAULT 0,complete INTEGER DEFAULT 0,consent TEXT NOT NULL,created INTEGER NOT NULL,last_login INTEGER NOT NULL,subscription TEXT DEFAULT 'free');
 CREATE TABLE IF NOT EXISTS identities(provider TEXT NOT NULL,subject_hash TEXT NOT NULL,user_id TEXT NOT NULL REFERENCES users(id),UNIQUE(provider,subject_hash));
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,actor TEXT NOT NULL,kind TEXT NOT NULL,role TEXT NOT NULL,csrf TEXT NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS admins(id TEXT PRIMARY KEY,username TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,password TEXT NOT NULL,totp TEXT,role TEXT NOT NULL,last_step INTEGER DEFAULT -1);
 CREATE TABLE IF NOT EXISTS otp(id TEXT PRIMARY KEY,phone TEXT NOT NULL,phone_hash TEXT NOT NULL,hash TEXT NOT NULL,expires INTEGER NOT NULL,attempts INTEGER DEFAULT 0,used INTEGER DEFAULT 0,consent TEXT NOT NULL,link_user TEXT);
 CREATE TABLE IF NOT EXISTS rates(k TEXT PRIMARY KEY,n INTEGER NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS oauth(state_hash TEXT PRIMARY KEY,provider TEXT NOT NULL,binding TEXT NOT NULL,verifier TEXT NOT NULL,nonce TEXT NOT NULL,expires INTEGER NOT NULL,consent TEXT NOT NULL,link_user TEXT);
 CREATE TABLE IF NOT EXISTS snapshots(user_id TEXT PRIMARY KEY REFERENCES users(id),revision INTEGER NOT NULL,body TEXT NOT NULL,counts TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS quote_links(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),quote_id TEXT NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL,last_view INTEGER NOT NULL DEFAULT 0,UNIQUE(user_id,quote_id));
 CREATE TABLE IF NOT EXISTS contract_links(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),contract_id TEXT NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL,last_view INTEGER NOT NULL DEFAULT 0,UNIQUE(user_id,contract_id));
 CREATE TABLE IF NOT EXISTS signed_contract_links(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),contract_id TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL,last_view INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS websign_archives(user_id TEXT NOT NULL REFERENCES users(id),contract_id TEXT NOT NULL,provider_id TEXT NOT NULL,payload_hash TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(user_id,contract_id,provider_id));
 CREATE TABLE IF NOT EXISTS statement_links(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),contract_id TEXT NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL,last_view INTEGER NOT NULL DEFAULT 0,UNIQUE(user_id,contract_id));
 CREATE TABLE IF NOT EXISTS receipt_links(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),contract_id TEXT NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL,last_view INTEGER NOT NULL DEFAULT 0,UNIQUE(user_id,contract_id));
 CREATE TABLE IF NOT EXISTS quote_document_links(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),quote_id TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('statement','receipt')),received_amount INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL,expires INTEGER NOT NULL,last_view INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS payment_document_archives(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL CHECK(kind IN ('statement','receipt')),body TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS document_send_reservations(reservation_key TEXT PRIMARY KEY,actor TEXT NOT NULL,kind TEXT NOT NULL,target_ref TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('pending','accepted','failed','unknown')),created INTEGER NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS guest_usage_counters(device_hash TEXT PRIMARY KEY, counts TEXT NOT NULL, updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS guest_payment_documents(token_hash TEXT PRIMARY KEY,guest_hash TEXT NOT NULL,quote_id TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('statement','receipt')),pdf_sealed TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS guest_local_sign_links(guest_hash TEXT NOT NULL,contract_id TEXT NOT NULL,payload_hash TEXT NOT NULL,provider_id TEXT NOT NULL UNIQUE,token_hash TEXT NOT NULL,sign_url TEXT NOT NULL,contract_body TEXT NOT NULL,signed_info TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(guest_hash,contract_id));
 CREATE TABLE IF NOT EXISTS websign_links(user_id TEXT NOT NULL REFERENCES users(id),contract_id TEXT NOT NULL,provider_id TEXT NOT NULL,sign_url TEXT NOT NULL,payload_hash TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL,PRIMARY KEY(user_id,contract_id));
 CREATE TABLE IF NOT EXISTS sign_redirect_links(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),contract_id TEXT NOT NULL,payload_hash TEXT NOT NULL,provider_id TEXT NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY,challenge TEXT NOT NULL,user_id TEXT,phrase TEXT NOT NULL,expires INTEGER NOT NULL,used INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS dispatch(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),body TEXT NOT NULL,status TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS notices(id TEXT PRIMARY KEY,title TEXT NOT NULL,body TEXT NOT NULL,target TEXT NOT NULL,starts INTEGER NOT NULL,ends INTEGER NOT NULL,important INTEGER DEFAULT 0,active INTEGER DEFAULT 1,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS alimtalk_logs(id TEXT PRIMARY KEY, actor TEXT NOT NULL, kind TEXT NOT NULL, target_ref TEXT NOT NULL, phone_mask TEXT NOT NULL, template_id TEXT NOT NULL, status TEXT NOT NULL, response TEXT NOT NULL, created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,detail TEXT NOT NULL,at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS schema_meta(version INTEGER PRIMARY KEY); INSERT OR IGNORE INTO schema_meta VALUES(2);`);
 const guestCols=new Set(db.prepare('PRAGMA table_info(guest_usage_counters)').all().map(r=>String(r.name)));
 // Legacy rows were produced by debug/test clients before distinguishing release builds.
 if(!guestCols.has('channel'))db.exec("ALTER TABLE guest_usage_counters ADD COLUMN channel TEXT NOT NULL DEFAULT 'test'");
 const signCols=new Set(db.prepare('PRAGMA table_info(websign_links)').all().map(r=>String(r.name)));
 if(!signCols.has('payload_hash'))db.exec("ALTER TABLE websign_links ADD COLUMN payload_hash TEXT NOT NULL DEFAULT ''");
 const deviceColumns=new Set(db.prepare('PRAGMA table_info(devices)').all().map(r=>String(r.name)));
 if(!deviceColumns.has('provider'))db.exec("ALTER TABLE devices ADD COLUMN provider TEXT NOT NULL DEFAULT ''");
 if(!deviceColumns.has('consent'))db.exec("ALTER TABLE devices ADD COLUMN consent TEXT NOT NULL DEFAULT '{}'");
 const oauthColumns=new Set(db.prepare('PRAGMA table_info(oauth)').all().map(r=>String(r.name)));
 if(!oauthColumns.has('device_request'))db.exec("ALTER TABLE oauth ADD COLUMN device_request TEXT NOT NULL DEFAULT ''");
 const userColumns=new Set(db.prepare('PRAGMA table_info(users)').all().map(r=>String(r.name)));
 const additions=[
  ['subscription_status',"TEXT NOT NULL DEFAULT 'active'"],
  ['subscription_expires',"INTEGER NOT NULL DEFAULT 0"],
  ['ad_free',"INTEGER NOT NULL DEFAULT 0"],
  ['entitlements',"TEXT NOT NULL DEFAULT '{}'"],
  ['subscription_updated',"INTEGER NOT NULL DEFAULT 0"]
 ];
 for(const [name,ddl] of additions)if(!userColumns.has(name))db.exec('ALTER TABLE users ADD COLUMN '+name+' '+ddl);
 db.exec("UPDATE users SET subscription='free' WHERE subscription IS NULL OR subscription=''; INSERT OR IGNORE INTO schema_meta VALUES(3); INSERT OR IGNORE INTO schema_meta VALUES(4); INSERT OR IGNORE INTO schema_meta VALUES(5); INSERT OR IGNORE INTO schema_meta VALUES(6); INSERT OR IGNORE INTO schema_meta VALUES(7); INSERT OR IGNORE INTO schema_meta VALUES(8);");
 // Document activity is independent of the business snapshot and its revision.
 // Customer names, amounts, link tokens and notification bodies stay encrypted.
 try{db.exec(`BEGIN IMMEDIATE;
 CREATE TABLE IF NOT EXISTS document_outbox(
  id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,
  variant TEXT NOT NULL,source_id TEXT NOT NULL,source_type TEXT NOT NULL,body TEXT NOT NULL,
  token_hash TEXT UNIQUE,expires INTEGER NOT NULL DEFAULT 0,log_id TEXT UNIQUE,
  delivery_status TEXT NOT NULL,provider_group_id TEXT NOT NULL DEFAULT '',provider_message_id TEXT NOT NULL DEFAULT '',
  provider_status_code TEXT NOT NULL DEFAULT '',sent_at INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL,updated INTEGER NOT NULL,
  delivered_at INTEGER NOT NULL DEFAULT 0,failed_at INTEGER NOT NULL DEFAULT 0,
  first_opened_at INTEGER NOT NULL DEFAULT 0,last_opened_at INTEGER NOT NULL DEFAULT 0,open_count INTEGER NOT NULL DEFAULT 0,
  sign_link_opened_at INTEGER NOT NULL DEFAULT 0,sign_link_open_count INTEGER NOT NULL DEFAULT 0,
  original_link_opened_at INTEGER NOT NULL DEFAULT 0,original_link_open_count INTEGER NOT NULL DEFAULT 0,
  signed_at INTEGER NOT NULL DEFAULT 0,sign_provider_id TEXT NOT NULL DEFAULT '',sign_payload_hash TEXT NOT NULL DEFAULT '',
  next_poll_at INTEGER NOT NULL DEFAULT 0,last_polled_at INTEGER NOT NULL DEFAULT 0,poll_attempts INTEGER NOT NULL DEFAULT 0,
  next_sign_poll_at INTEGER NOT NULL DEFAULT 0,last_sign_polled_at INTEGER NOT NULL DEFAULT 0,sign_poll_attempts INTEGER NOT NULL DEFAULT 0
 );
 CREATE INDEX IF NOT EXISTS document_outbox_owner ON document_outbox(user_id,created DESC);
 CREATE INDEX IF NOT EXISTS document_outbox_delivery_due ON document_outbox(next_poll_at,delivery_status);
 CREATE INDEX IF NOT EXISTS document_outbox_signature_due ON document_outbox(next_sign_poll_at,signed_at);
 CREATE TABLE IF NOT EXISTS document_events(id TEXT PRIMARY KEY,document_id TEXT NOT NULL REFERENCES document_outbox(id),user_id TEXT NOT NULL REFERENCES users(id),type TEXT NOT NULL,at INTEGER NOT NULL,body TEXT NOT NULL,UNIQUE(document_id,type));
 CREATE TABLE IF NOT EXISTS document_notifications(id TEXT PRIMARY KEY,document_id TEXT NOT NULL REFERENCES document_outbox(id),user_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL,read_at INTEGER NOT NULL DEFAULT 0,UNIQUE(document_id,kind));
 CREATE INDEX IF NOT EXISTS document_notifications_owner ON document_notifications(user_id,read_at,created DESC);
 CREATE TABLE IF NOT EXISTS document_notification_settings(user_id TEXT PRIMARY KEY REFERENCES users(id),body TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS document_open_challenges(hash TEXT PRIMARY KEY,document_id TEXT NOT NULL REFERENCES document_outbox(id),token_hash TEXT NOT NULL,visitor_hash TEXT NOT NULL,mode TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL,used_at INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS document_open_visitors(document_id TEXT NOT NULL REFERENCES document_outbox(id),visitor_hash TEXT NOT NULL,action TEXT NOT NULL,last_at INTEGER NOT NULL,PRIMARY KEY(document_id,visitor_hash,action));
 INSERT OR IGNORE INTO schema_meta VALUES(9); COMMIT;`);}catch(error){try{db.exec('ROLLBACK');}catch{}db.close();throw error;}
 const key=Buffer.from(keyHex,'hex');
 const hash=v=>crypto.createHmac('sha256',key).update(String(v)).digest('hex');
 function seal(value){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);const data=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);return [iv.toString('base64'),c.getAuthTag().toString('base64'),data.toString('base64')].join('.');}
 function open(value){const parts=value.split('.');if(parts.length!==3||parts.some(s=>Buffer.from(s,'base64').toString('base64')!==s))throw Error('Invalid encrypted record');const [a,b,c]=parts;if(Buffer.from(a,'base64').length!==12||Buffer.from(b,'base64').length!==16)throw Error('Invalid encryption header');const d=crypto.createDecipheriv('aes-256-gcm',key,Buffer.from(a,'base64'));d.setAuthTag(Buffer.from(b,'base64'));return JSON.parse(Buffer.concat([d.update(Buffer.from(c,'base64')),d.final()]).toString('utf8'));}
 const one=(sql,...v)=>db.prepare(sql).get(...v);const all=(sql,...v)=>db.prepare(sql).all(...v);const run=(sql,...v)=>db.prepare(sql).run(...v);
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{const out=fn();db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}
 function log(actor,action,target='',detail={}){run('INSERT INTO audit(actor,action,target,detail,at) VALUES(?,?,?,?,?)',actor,action,target,JSON.stringify(detail),Date.now());}
 function rate(k,limit,ms){const now=Date.now(),h=hash(k);return tx(()=>{const row=one('SELECT * FROM rates WHERE k=?',h);if(!row||row.expires<=now){run('INSERT OR REPLACE INTO rates VALUES(?,?,?)',h,1,now+ms);return true;}if(row.n>=limit)return false;run('UPDATE rates SET n=n+1 WHERE k=?',h);return true;});}
 // Never recover corrupted databases by replacing them with an empty store.
 return {db,one,all,run,tx,log,rate,hash,seal,open};
}
module.exports={createStore};

