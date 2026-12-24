-- De un nivel único a permisos que se combinan (eventos, limpieza o los dos).
CREATE TYPE "stock"."PermisoStock" AS ENUM ('EVENTOS', 'LIMPIEZA', 'ADMINISTRAR');

ALTER TABLE "stock"."AccesoRol" ADD COLUMN "permisos" "stock"."PermisoStock"[];
UPDATE "stock"."AccesoRol"
   SET "permisos" = CASE "nivel" WHEN 'ADMINISTRADOR' THEN ARRAY['ADMINISTRAR'] ELSE ARRAY['EVENTOS'] END::"stock"."PermisoStock"[];
ALTER TABLE "stock"."AccesoRol" DROP COLUMN "nivel";

DROP TYPE "stock"."NivelAcceso";
