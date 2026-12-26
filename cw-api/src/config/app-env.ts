import { config } from "dotenv"
config()
export const MongoDBconfig={
    url:process.env.DB_URL,
    DBname:process.env.DB_NAME
}

export const Secrets={
    jwtSecret:process.env.JWT_SECRET
}