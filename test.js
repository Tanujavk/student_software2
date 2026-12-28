// Run: npm i @electric-sql/pglite && node test.js
const fs=require('fs'),assert=require('assert');
(async()=>{
 const {PGlite}=await import('@electric-sql/pglite');const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('t.uid',true),'')::uuid$$;
 grant usage on schema auth,public to authenticated,anon;`);
 await db.exec(fs.readFileSync('schema.sql','utf8'));
 const F='00000000-0000-0000-0000-000000000001',S='00000000-0000-0000-0000-000000000002';
 await db.exec(`insert into auth.users values('${F}','{}'),('${S}','{}');update profiles set role='faculty' where id='${F}';`);
 const as=id=>db.exec(`reset role;select set_config('t.uid','${id}',false);set role authenticated`);
 await as(F);
 await db.exec(`insert into topics(subject,title,body) values('CS','Stacks','x');insert into questions(topic_id,prompt,options,answer) values(1,'q','["a","b"]',1);`);
 await as(S);
 assert.equal((await db.query('select * from topics')).rows.length,0);
 await assert.rejects(db.query(`select submit_quiz(1,'{}')`));
 await as(F);await db.exec('update topics set published=true');
 await as(S);
 assert.equal((await db.query('select * from questions')).rows.length,0);
 await assert.rejects(db.query(`insert into topics(subject,title,body) values('a','b','c')`));
 await assert.rejects(db.query(`update profiles set role='admin'`));
 assert.equal((await db.query(`select submit_quiz(1,'{"1":1}') r`)).rows[0].r.score,1);
 console.log('All database and security tests passed');
})().catch(e=>{console.error(e);process.exit(1)});
