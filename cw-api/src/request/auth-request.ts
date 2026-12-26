import z from "zod"

const LoginSchema=z.object({
    email:z.string().nonempty().nonoptional(),
    password:z.string().nonempty().nonoptional()
})


export const RegisterSchema=z.object({
    firstName:z.string().nonempty("First Name is required").min(2).max(20),
    lastName:z.string().nonempty("Last Name is required").min(2).max(20),
    email:z.email().nonempty("Email is required"),
    password:z.string().min(8, "Password must contain at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
    passwordConfirm:z.string().nonempty(),
    role: z.enum(["customer", "contractor"]),
}).refine((data)=>data.password===data.passwordConfirm,
{message:"Password and Confirm Password Does not match",
path:['passwordConfirm']})

export default LoginSchema