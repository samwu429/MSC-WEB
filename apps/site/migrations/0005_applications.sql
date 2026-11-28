-- Department applications sent from /apply: a student's contact details, a first choice and an optional second choice
-- among the five Departments, and a short introduction. The shared validator checks every field before a row is
-- written; the CHECKs keep the choices to real Departments and never the same one twice. client_key is a SHA-256 of the
-- connecting IP, the UTC date and a fixed string, kept only for the hourly rate limit: the daily cron clears it once the
-- application is a day old, so within two days, and deletes the whole application 180 days after it was sent. No raw IP
-- address is stored.
-- 从 /apply 提交的部门申请：学生的联系方式、五个部门中的第一志愿与可选的第二志愿，以及一段简短的自我介绍。写入之前，共享校验器会检查每个字段；
-- CHECK 约束保证志愿都是真实存在的部门，且两个志愿不会相同。client_key 是连接 IP、UTC 日期与一个固定字符串的 SHA-256，只用于每小时的提交限制：
-- 每日定时任务在申请满一天后将其清空（即两天之内），并在申请提交 180 天后删除整份申请。不保存任何原始 IP 地址。
CREATE TABLE applications (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  student_number TEXT NOT NULL,
  email TEXT NOT NULL,
  wechat TEXT NOT NULL,
  first_choice TEXT NOT NULL CHECK (first_choice IN ('technology', 'academic', 'publicity', 'sponsorship', 'events')),
  second_choice TEXT CHECK (
    second_choice IS NULL OR (second_choice IN ('technology', 'academic', 'publicity', 'sponsorship', 'events') AND second_choice <> first_choice)
  ),
  introduction TEXT NOT NULL,
  client_key TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX applications_created ON applications (created_at);
CREATE INDEX applications_client ON applications (client_key);
