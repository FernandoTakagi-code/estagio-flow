CREATE TYPE curso_estagio AS ENUM ('enfermagem', 'radiologia');

ALTER TABLE instituicao
  ADD COLUMN curso curso_estagio NOT NULL DEFAULT 'enfermagem';
