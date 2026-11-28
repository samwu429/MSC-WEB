import { DEFAULT_SITE_SETTINGS, MAX_URL_LENGTH, SETTINGS_LIMITS, type SiteSettings } from '@msc-web/content';
import { Checkbox, LocalizedInput, TextInput } from '../../../shared/ui/fields';
import { Panel } from '../../../shared/ui/layout';
import { PARAGRAPH_HINT, type SectionProps } from './section';

/**
 * How to join: the join text and link, and the switch for the Department application form, which sits here because
 * joining a Department is the next step after joining the Group. The switch edits its own group of the settings.
 * 加入方式：加入说明与链接，以及部门申请表的开关。加入部门是加入联盟之后的下一步，因此开关放在这里。开关编辑的是设置中独立的一组。
 */
export function JoinSection({
  value,
  onPatch,
  issues,
  applications,
  onPatchApplications,
}: SectionProps<'join'> & { applications: SiteSettings['applications']; onPatchApplications: (part: Partial<SiteSettings['applications']>) => void }) {
  return (
    <Panel title="加入我们" description="说明如何成为成员、“加入我们”按钮的去向，以及是否开放部门申请。">
      <LocalizedInput
        label="加入说明"
        value={value.text}
        onChange={(text) => onPatch({ text })}
        issues={issues}
        field="join.text"
        required
        multiline
        maxLength={SETTINGS_LIMITS.joinText}
        hint={PARAGRAPH_HINT}
      />
      <TextInput
        label="加入链接"
        value={value.url}
        onChange={(url) => onPatch({ url })}
        issues={issues}
        field="join.url"
        maxLength={MAX_URL_LENGTH}
        placeholder={DEFAULT_SITE_SETTINGS.join.url}
        hint={`可以填写本站路径（例如 ${DEFAULT_SITE_SETTINGS.join.url}），也可以填写以 https:// 开头的完整网址。留空时使用 ${DEFAULT_SITE_SETTINGS.join.url}。`}
      />
      <Checkbox
        label="开放部门申请"
        checked={applications.open}
        onChange={(open) => onPatchApplications({ open })}
        hint="关闭后，申请页面只显示“目前暂不接受申请”，首页不再显示申请按钮。"
        issues={issues}
        field="applications.open"
        asSwitch
      />
    </Panel>
  );
}
