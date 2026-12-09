import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Teacher } from '../entities/teacher.entity.js';
import { Repository } from 'typeorm';
import { hashPasswordSync, verifyPassword } from './password.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
export type PublicTeacher  = Pick<Teacher, 'id' | 'name' | 'slug' |'email'>;
@Injectable()
export class AuthService {
    private readonly dummyHash = hashPasswordSync(randomUUID());

    constructor (
        @InjectRepository(Teacher) private readonly teachers: Repository<Teacher>,
        private readonly jwt:JwtService
    ){}

    async login(dto:LoginDto){
      const email = dto.email.trim().toLowerCase()
      const teacher = await this.teachers.findOne({where:{email}})

      const passwordMatches = await verifyPassword(
        dto.password,
        teacher?.passwordHash ?? this.dummyHash
      )

      if(!teacher || ! passwordMatches){
        throw new UnauthorizedException('Invalid email or password')
      }

      const accessToken = await this.jwt.signAsync({sub:teacher.id});

      return {accessToken, teacher:this.toPublic(teacher)}
    }

    async getTeacher(id:string): Promise<PublicTeacher>{
        const teacher = await this.teachers.findOne({where:{id}})
        if(!teacher){
            throw new UnauthorizedException();

        }
        return this.toPublic(teacher)
    }
    private toPublic(teacher:Teacher):PublicTeacher{
        return{
            id:teacher.id,
            name:teacher.name,
            slug:teacher.slug,
            email:teacher.email,
        }
    }
}
