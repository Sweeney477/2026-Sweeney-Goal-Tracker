const { PGlite } = await import(process.env.GOAL_TEST_PGLITE_MODULE || '@electric-sql/pglite')
import assert from 'node:assert/strict'
import fs from 'node:fs'
const db = new PGlite()
const a='00000000-0000-4000-8000-000000000001', b='00000000-0000-4000-8000-000000000002'
const g='00000000-0000-4000-8000-000000000003', h='00000000-0000-4000-8000-000000000004'
await db.exec(`
create role authenticated; create role anon;
create schema auth; grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.goals(id uuid primary key, user_id uuid not null,start_date date,end_date date);
alter table goals enable row level security; grant select,insert,update,delete on goals to authenticated;
create policy owner on goals for all to authenticated using (user_id=auth.uid()) with check(user_id=auth.uid());
insert into goals values ('${g}','${a}','2027-01-01','2027-12-31'),('${h}','${b}','2027-01-01','2027-12-31');
`)
await db.exec(fs.readFileSync(new URL('../supabase/drafts/goal_metrics.sql',import.meta.url),'utf8'))
await db.exec(`update goals set metric_mode='sum',metric_unit='pages',metric_period='week',metric_target=100;`)
await assert.rejects(db.exec(`update goals set metric_target=null where id='${g}'`))
await assert.rejects(db.exec(`update goals set metric_target='NaN' where id='${g}'`))
await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);`)
await db.exec(`insert into goal_readings values ('${g}','2027-01-05',20);`)
await db.exec(`insert into goal_readings values ('${g}','2027-01-05',35) on conflict(goal_id,date) do update set value=excluded.value;`)
assert.equal((await db.query('select value from goal_readings')).rows[0].value,35)
await assert.rejects(db.exec(`insert into goal_readings values ('${h}','2027-01-05',20)`))
await assert.rejects(db.exec(`insert into goal_readings values ('${g}','2026-12-31',20)`))
await assert.rejects(db.exec(`insert into goal_readings values ('${g}','2027-01-06',-1)`))
await db.exec(`select set_config('request.jwt.claim.sub','${b}',false);`)
assert.equal((await db.query('select * from goal_readings')).rows.length,0)
await db.exec(`update goal_readings set value=99 where goal_id='${g}'; delete from goal_readings where goal_id='${g}';`)
await db.exec(`select set_config('request.jwt.claim.sub','${a}',false);`)
assert.equal((await db.query('select value from goal_readings')).rows[0].value,35)
await db.exec('reset role; set role anon')
await assert.rejects(db.query('select * from goal_readings'))
console.log('PASS: SQL draft, invalid constraints, daily replacement, cross-account read/write/delete and anonymous denial.')
await db.close()
