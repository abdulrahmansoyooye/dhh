import { Column, CreateDateColumn, Entity, OneToMany, PrimaryColumn } from "typeorm";
import { Section } from "./section.entity.js";
import { Lecture } from "./lecture.entity.js";


@Entity('teachers')
export class Teacher{
    @PrimaryColumn({'type':'uuid',default:()=>'gen_random_uuid()'})
    id:string

    @Column({type:'varchar',length:150})
    name:string

    @Column({type:'varchar',length:100,unique:true})
    slug:string

    @Column({type:'varchar',length:20,unique:true})
    email:string

    @Column({name:'password_hash',type:'varchar',length:255})
    passwordHash:string
    @CreateDateColumn({name:'created_at',type:'timestamptz'})
    createdAt:Date

    @OneToMany(()=>Section, (section)=>section.teacher)
    sections:Section[];

    @OneToMany(()=>Lecture,(lecture)=>lecture.teacher)
    lectures:Lecture[];


}