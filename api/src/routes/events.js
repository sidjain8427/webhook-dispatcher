const express = require("express");
const pool = require("../db");

const router = express.Router();

router.post("/events", async (req,res)=>{
 const {payload,target_url}=req.body;

 await pool.query(
  `INSERT INTO webhook_events(payload,target_url)
   VALUES($1,$2)`,
   [payload,target_url]
 );

 res.status(202).send("Accepted");
});

module.exports=router;