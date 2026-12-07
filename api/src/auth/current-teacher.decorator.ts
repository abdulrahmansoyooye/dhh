import { createParamDecorator, ExecutionContext, UnauthorizedException } from "@nestjs/common";
import { AuthenticatedRequest } from "./authnticated-request.js";

export const CurrentTeacherID = createParamDecorator(
    (_data:unknown,context:ExecutionContext):string=>{
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        if(!request.teacherId){
            throw new UnauthorizedException();
        }
        return request.teacherId
    }
)