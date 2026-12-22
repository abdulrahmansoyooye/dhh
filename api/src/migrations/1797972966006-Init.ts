import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1797972966006 implements MigrationInterface {
    name = 'Init1797972966006'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "sections" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "teacher_id" uuid NOT NULL, "parent_id" uuid, "title" character varying(200) NOT NULL, "sort_order" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f9749dd3bffd880a497d007e450" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_3c038413a53c95ba129b03f2b1" ON "sections"  ("teacher_id", "parent_id") `);
        await queryRunner.query(`CREATE TABLE "teachers" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(150) NOT NULL, "slug" character varying(100) NOT NULL, "email" character varying(20) NOT NULL, "password_hash" character varying(255) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_e2541d9d116dd015c27a2765870" UNIQUE ("slug"), CONSTRAINT "UQ_7568c49a630907119e4a665c605" UNIQUE ("email"), CONSTRAINT "PK_a8d4f83be3abe4c687b0a0093c8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."upload_status" AS ENUM('pending', 'uploading', 'uploaded', 'failed')`);
        await queryRunner.query(`CREATE TABLE "lecture_audio_parts" ("id" uuid NOT NULL, "lecture_id" uuid NOT NULL, "part_number" integer NOT NULL, "storage_key" character varying(500), "duration_ms" integer NOT NULL DEFAULT '0', "size_bytes" integer NOT NULL DEFAULT '0', "upload_status" "public"."upload_status" NOT NULL DEFAULT 'pending', CONSTRAINT "UQ_9e41c64ad4c97c2c13f74f883e5" UNIQUE ("lecture_id", "part_number"), CONSTRAINT "PK_d8b932b7b22f331d93dbfddfa8a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."lecture_status" AS ENUM('uploading', 'draft', 'published', 'failed')`);
        await queryRunner.query(`CREATE TABLE "lectures" ("id" uuid NOT NULL, "lesson_number" integer, "teacher_id" uuid NOT NULL, "section_id" uuid NOT NULL, "recorded_on" date NOT NULL, "title" character varying(300) NOT NULL, "status" "public"."lecture_status" NOT NULL DEFAULT 'uploading', "duration_ms" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "published_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_0fbf04287eb4e401af19caf7677" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_67cdd3eca34a12294b8605a4d6" ON "lectures"  ("teacher_id", "section_id", "lesson_number") `);
        await queryRunner.query(`ALTER TABLE "sections" ADD CONSTRAINT "FK_28d47c2e09cd555e40250674280" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "sections" ADD CONSTRAINT "FK_05139dcde2d68e1950043617087" FOREIGN KEY ("parent_id") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lecture_audio_parts" ADD CONSTRAINT "FK_3cc232b7229b61826f33f74f5c2" FOREIGN KEY ("lecture_id") REFERENCES "lectures"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lectures" ADD CONSTRAINT "FK_35752b74387131b4fe24fd62c23" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lectures" ADD CONSTRAINT "FK_9f95ebf78e2d3e2b97b09dbc431" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "lectures" DROP CONSTRAINT "FK_9f95ebf78e2d3e2b97b09dbc431"`);
        await queryRunner.query(`ALTER TABLE "lectures" DROP CONSTRAINT "FK_35752b74387131b4fe24fd62c23"`);
        await queryRunner.query(`ALTER TABLE "lecture_audio_parts" DROP CONSTRAINT "FK_3cc232b7229b61826f33f74f5c2"`);
        await queryRunner.query(`ALTER TABLE "sections" DROP CONSTRAINT "FK_05139dcde2d68e1950043617087"`);
        await queryRunner.query(`ALTER TABLE "sections" DROP CONSTRAINT "FK_28d47c2e09cd555e40250674280"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_67cdd3eca34a12294b8605a4d6"`);
        await queryRunner.query(`DROP TABLE "lectures"`);
        await queryRunner.query(`DROP TYPE "public"."lecture_status"`);
        await queryRunner.query(`DROP TABLE "lecture_audio_parts"`);
        await queryRunner.query(`DROP TYPE "public"."upload_status"`);
        await queryRunner.query(`DROP TABLE "teachers"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_3c038413a53c95ba129b03f2b1"`);
        await queryRunner.query(`DROP TABLE "sections"`);
    }

}
