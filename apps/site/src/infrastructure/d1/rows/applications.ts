import type { Department, DepartmentApplication } from '@msc-web/content';

/** A row of the applications table. client_key stays in the database; no reader needs it. */
/** applications 表的一行。client_key 只留在数据库中，任何读取方都不需要它。 */
export interface ApplicationRow {
  id: string;
  name: string;
  student_number: string;
  email: string;
  wechat: string;
  first_choice: string;
  second_choice: string | null;
  introduction: string;
  created_at: string;
}

export function toDepartmentApplication(row: ApplicationRow): DepartmentApplication {
  return {
    id: row.id,
    name: row.name,
    studentNumber: row.student_number,
    email: row.email,
    wechat: row.wechat,
    firstChoice: row.first_choice as Department,
    secondChoice: (row.second_choice as Department | null) ?? null,
    introduction: row.introduction,
    createdAt: row.created_at,
  };
}
