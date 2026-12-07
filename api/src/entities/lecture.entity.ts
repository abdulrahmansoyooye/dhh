import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryColumn } from "typeorm";
import type { Relation } from "typeorm";
import { Teacher } from "./teacher.entity.js";
import { Section } from "./section.entity.js";
import { LectureAudioPart } from "./lecturepart.entity.js";
export enum LectureStatus{
    Uploading = 'uploading',
    Draft = 'draft',
    Published  = 'published',
    Failed = 'failed'
}

@Entity('lectures')
@Index(["teacherId","sectionId",'lessonNumber'])
export class Lecture{
    @PrimaryColumn('uuid')
    id:string

    @Column({type:'int',name:'lesson_number',nullable:true})
    lessonNumber:number | null

    @Column({type:'uuid',name:'teacher_id'})
    teacherId:string;
    
    @ManyToOne(()=>Teacher,(teacher)=>teacher.lectures,{onDelete:'CASCADE'})
    @JoinColumn({name:'teacher_id'})
    teacher:Relation<Teacher>


    @Column({type:'uuid',name:'section_id'})
    sectionId:string;
     @ManyToOne(()=>Section,(section)=>section.lectures,{onDelete:'NO ACTION'})
    @JoinColumn({name:'section_id'})
    section:Relation<Section>

    @Column({type:'date',name:'recorded_on'})
    recordedOn:string;
  

    @OneToMany(()=>Section,(section)=>section.parent)
    children:Section[];

    @Column({type:'varchar',length:300})
    title:string;

    @Column({type:'enum',enum:LectureStatus,enumName:'lecture_status',default:LectureStatus.Uploading})
    status:LectureStatus;

    @Column({type:'int',name:'duration_ms',default:0})
    durationMs:number;



    @CreateDateColumn({name:'created_at',type:'timestamptz'})
    createdAt:Date

    @Column({type:'timestamptz',name:'published_at',nullable:true})
    publishedAt:Date | null

    @OneToMany(()=>LectureAudioPart,(part)=>part.lecture)
    audioParts:LectureAudioPart[];
    
}