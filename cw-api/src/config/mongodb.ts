import mongoose from "mongoose"
import { MongoDBconfig } from "./app-env"

(async()=>{
    try{
        await mongoose.connect(MongoDBconfig.url as string,{
            dbName:MongoDBconfig.DBname,
            autoCreate:true,//incase if there is no database with the name we provide then it will create a db auto
            autoIndex:true
        })  //connect function returns promise
        console.log("MongoDB connected successfully")
    }catch(exception){
        console.error("Error Connecting MongoDB")
        process.exit(1)
    }
})()