import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { isUUID } from "class-validator";
import { Observable } from "rxjs";
import { AuthenticatedRequest } from "./authnticated-request.js";
import { JwtService } from "@nestjs/jwt";

@Injectable()
export class AuthGuard implements CanActivate{
    constructor(private readonly jwt:JwtService){}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

        const [scheme,token] = request.headers.autorization?.split(' ') ?? [];
        if(scheme !== 'Bearer' || !token){
            throw new UnauthorizedException();
        }

        try {
            const payload = await this.jwt.verifyAsync<{sub?:unknown}>(token);
            if(typeof payload.sub !== 'string' || !isUUID(payload.sub)){
                throw new UnauthorizedException();
            }
            request.teacherId = payload.sub;
        } catch  {
            throw new UnauthorizedException();
        }
        return true
    }
}