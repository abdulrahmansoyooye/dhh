import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryColumn } from "typeorm";
import type { Relation } from "typeorm";
import { Teacher } from "./teacher.entity.js";
import { Lecture } from "./lecture.entity.js";


@Entity('sections')
@Index(["teacherId","parentId"])
export class Section{
    @PrimaryColumn({'type':'uuid',default:()=>'gen_random_uuid()'})
    id:string

    @Column({type:'uuid',name:'teacher_id'})
    teacherId:string
    
    @ManyToOne(()=>Teacher,(teacher)=>teacher.sections,{onDelete:'CASCADE'})
    @JoinColumn({name:'teacher_id'})
    teacher:Relation<Teacher>

    @Column({type:'uuid',name:'parent_id',nullable:true})
    parentId:string | null;

    @ManyToOne(()=>Section,(section)=>section.children,{
        onDelete:'CASCADE',
        nullable:true
    })
    @JoinColumn({name:'parent_id'})
    parent:Relation<Section> | null;
  

    @OneToMany(()=>Section,(section)=>section.parent)
    children:Section[];

    @Column({type:'varchar',length:200})
    title:string;



    @Column({name:'sort_order',type:'int',default:0})
    sortOrder:number

    @CreateDateColumn({name:'created_at',type:'timestamptz'})
    createdAt:Date

    @OneToMany(()=>Lecture, (lecture)=>lecture.teacher)
    lectures:Lecture[];


    
}