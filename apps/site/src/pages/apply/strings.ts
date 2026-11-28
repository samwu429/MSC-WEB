import type { LocalizedText } from '@msc-web/content';

/**
 * Fixed text of the Department application form and the page an application leads to. What the form says about a
 * field that needs fixing is APPLICATION_ISSUE_TEXT in @msc-web/content, next to the rules it describes.
 * 部门申请表及提交后页面的固定文字。表单对需要修改的字段所作的说明是 @msc-web/content 中的 APPLICATION_ISSUE_TEXT，与其所描述的规则放在一起。
 */
export const APPLY = {
  heroEyebrow: { zh: '加入部门', en: 'Join a Department' },
  heroTitle: { zh: '申请加入部门', en: 'Apply to a Department' },
  heroLead: {
    zh: '介绍一下你自己和想加入的部门。每位成员最多可以加入两个部门，部长会通过邮件或微信联系你。',
    en: 'Tell us about yourself and the Department you would like to join. Every member may join up to two Departments, and the Head will contact you by email or WeChat.',
  },
  departmentsLink: { zh: '各部门职能', en: 'What each Department does' },

  nameLabel: { zh: '姓名', en: 'Name' },
  studentNumberLabel: { zh: '学号', en: 'Student number' },
  emailLabel: { zh: '学校邮箱', en: 'U of T email' },
  emailHint: { zh: '你的 @mail.utoronto.ca 邮箱', en: 'Your @mail.utoronto.ca address' },
  wechatLabel: { zh: '微信号', en: 'WeChat ID' },
  firstChoiceLabel: { zh: '第一志愿', en: 'First choice' },
  firstChoicePrompt: { zh: '请选择部门', en: 'Choose a Department' },
  secondChoiceLabel: { zh: '第二志愿（可选）', en: 'Second choice (optional)' },
  secondChoiceNone: { zh: '无', en: 'None' },
  introductionLabel: { zh: '自我介绍', en: 'About you' },
  introductionHint: {
    zh: '你的专业与年级、为什么想加入这个部门，以及相关经历。不超过 1000 字。',
    en: 'Your program and year, why this Department, and anything you have done that fits. Up to 1,000 characters.',
  },
  honeypotLabel: { zh: '请留空', en: 'Leave this empty' },

  privacy: {
    zh: '只有以下人员能看到你的申请：主席、秘书长、你所选部门的部长，以及负责本网站的科技部部长与系统管理员。我们只会用它联系你加入部门的事，并在你提交六个月后删除。',
    en: 'Only these people can read your application: the President, the Secretary-General, the Head of each Department you choose, and the Head of Technology and the system administrator, who run this website. We use it only to contact you about joining and delete it six months after you send it.',
  },
  /** The sentence around the contact email: the text before the link, then after it. */
  /** 联系邮箱所在的句子：链接之前的文字与之后的文字。 */
  withdrawBefore: { zh: '如需修改或撤回申请，请发邮件至 ', en: 'To change or withdraw your application, email ' },
  withdrawAfter: { zh: '。', en: '.' },
  submit: { zh: '提交申请', en: 'Send application' },

  errorSummaryTitle: { zh: '请修改以下内容', en: 'Please fix the following' },
  /** Read out before each field's error by screen readers only. */
  /** 只由读屏软件在每个字段的错误之前读出。 */
  errorPrefix: { zh: '错误：', en: 'Error: ' },
  rateLimited: {
    zh: '该网络提交的申请过多，请一小时后再试。',
    en: 'Too many applications from this connection. Please try again in an hour.',
  },

  closedTitle: { zh: '目前暂不接受申请', en: 'Applications are closed for now' },
  closedText: { zh: '部门申请通常在每学期开始时开放。', en: 'Department applications usually open at the start of each term.' },
  originTitle: { zh: '无法接收这份申请', en: 'This application could not be sent' },
  originText: {
    zh: '申请只能通过本网站上的申请表提交。请打开申请表，重新填写并提交。',
    en: 'Applications can only be sent from the form on this site. Please open the form and send your application from there.',
  },
  tooLargeTitle: { zh: '申请内容过长，无法提交', en: 'This application is too long to send' },
  tooLargeText: { zh: '请缩短填写的内容后重新提交。', en: 'Please shorten your answers and send the form again.' },
  backToForm: { zh: '返回申请表', en: 'Back to the application form' },

  sentTitle: { zh: '申请已提交', en: 'Application sent' },
  sentText: {
    zh: '谢谢！你所选部门的部长会通过邮件或微信联系你。',
    en: 'Thank you. The Head of the Department you chose will contact you by email or WeChat.',
  },
} satisfies Record<string, LocalizedText>;
