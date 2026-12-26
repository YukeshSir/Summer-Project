import { Request } from "express";


export interface IUserDetail{
        id: string;
        firstName:string;
        lastName:string;
        email:string;
        password?:string;
        passwordConfirm?:string;
        role:string;
}

export interface AuthRequest extends Request{
    LoggedInUserDetail?: IUserDetail
}