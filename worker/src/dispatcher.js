const {Pool}=require("pg");
const axios=require("axios");
const sign=require("./signature");

const pool=new Pool({
 connectionString:process.env.DATABASE_URL
});

const BASE_DELAY=2000;

async function run(){

 const client=await pool.connect();

 try{

 await client.query("BEGIN");

 const {rows}=await client.query(`
 SELECT * FROM webhook_events
 WHERE status IN('pending','retrying')
 AND next_retry_at<=NOW()
 FOR UPDATE SKIP LOCKED
 LIMIT 5
 `);

 for(let job of rows){

 try{

 await axios.post(job.target_url,job.payload,{
 timeout:2000,
 headers:{
  "X-Webhook-Signature":
   sign(job.payload)
 }
 });

 console.log("SUCCESS",job.id);

 await client.query(
  `UPDATE webhook_events
   SET status='success'
   WHERE id=$1`,
   [job.id]
 );

 }catch(e){

 const attempt=job.attempt_count+1;
 const delay=BASE_DELAY*(2**attempt);

 console.log(
 `FAIL ${job.id}
 retry in ${delay/1000}s`
 );

 await client.query(
 `UPDATE webhook_events
 SET attempt_count=$1,
 status='retrying',
 next_retry_at=
 NOW()+($2||' milliseconds')::interval
 WHERE id=$3`,
 [attempt,delay,job.id]
 );

 }

 }

 await client.query("COMMIT");

 }catch(e){
 await client.query("ROLLBACK");
 }

 client.release();

}

module.exports=run;