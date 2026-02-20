const express=require("express");
const app=express();
app.use(express.json());

app.post("/webhook",async(req,res)=>{

 if(Math.random()<0.7){
 await new Promise(r=>setTimeout(r,3000));
 return res.status(500).send("FAIL");
 }

 res.status(200).send("OK");

});

app.listen(4000,
 ()=>console.log("Receiver running"));