import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { AuthGuard } from './auth.guard.js';
import { CurrentTeacherID } from './current-teacher.decorator.js';

@Controller('auth')
export class AuthController {
    constructor(private readonly auth:AuthService){}

    @Post('login')
    @HttpCode(200)
    login(@Body() dto:LoginDto){
        return this.auth.login(dto)
    }

    @Get('me')
    @UseGuards(AuthGuard)
    me(@CurrentTeacherID() teacherId:string){
        return this.auth.getTeacher(teacherId)
    }
}
