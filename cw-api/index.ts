import http from "http";
import app from "./src/app";


const server=http.createServer(app)

const HOST="127.0.0.1"

const PORT=9005

server.listen(PORT,HOST,()=>{
    console.log("Server is running on port "+PORT)
    console.log("To disconnect Server, Press CTRL + C ")
})

server.on("error",(err)=>{
    console.error(err)
    console.log("Server Error ",err.message)
    process.exit(1)
})

//username:yukeshmaharjan010_db_user
//password:yKDHylgnP0vP13Cl

//username:user-62
//password:T0LXset9q2GjjDT1