import type { Service } from '@homora/shared';
import { t } from '@/i18n';
import { ToolCopyButton } from '../tool-actions';
import { ToolColumns, ToolOutput, ToolTextField } from '../tool-fields';
import { ToolScreen } from '../tool-screen';
import { useToolDraft } from '../use-tool-draft';
import { explainCidr, type CidrFacts, type CidrFailure, type MemberFailure } from './cidr';

const EXAMPLE = { cidr: '192.0.2.64/26', member: '192.0.2.127' };

const networkError = (error: CidrFailure) => {
  if (error === 'empty') return t('tools.cidr.error.empty');
  if (error === 'too-long') return t('tools.cidr.error.tooLong');
  if (error === 'prefix') return t('tools.cidr.error.prefix');
  return t('tools.cidr.error.malformed');
};

const memberError = (error: MemberFailure) =>
  error === 'family' ? t('tools.cidr.error.family') : t('tools.cidr.error.member');

function resultText(facts: CidrFacts, membership: string): string {
  const lines = [
    `${t('tools.cidr.network')}: ${facts.network}`,
    `${t('tools.cidr.prefix')}: ${facts.prefix}`,
    `${t('tools.cidr.first')}: ${facts.first}`,
    `${t('tools.cidr.last')}: ${facts.last}`,
    `${t('tools.cidr.count')}: ${facts.count}`,
  ];
  if (facts.netmask) lines.push(`${t('tools.cidr.netmask')}: ${facts.netmask}`);
  if (facts.broadcast) lines.push(`${t('tools.cidr.broadcast')}: ${facts.broadcast}`);
  if (facts.family === 'ipv4' && !facts.broadcast) lines.push(t('tools.cidr.noBroadcast'));
  if (facts.family === 'ipv6') lines.push(t('tools.cidr.ipv6Last'));
  if (membership) lines.push(membership);
  return lines.join('\n');
}

/** Local IPv4 and IPv6 network calculator. The address count is never built by enumeration. */
export default function CidrTool({ services }: { services: readonly Service[] }) {
  void services;
  const draft = useToolDraft('cidr', EXAMPLE);
  const cidr = draft.fields.cidr ?? '';
  const member = draft.fields.member ?? '';
  const explained = explainCidr(cidr, member);
  const membership =
    explained.ok && explained.member && !('error' in explained.member)
      ? t(explained.member.inside ? 'tools.cidr.inside' : 'tools.cidr.outside', {
          address: explained.member.address,
        })
      : '';
  return (
    <ToolScreen
      title={t('tools.cidr.title')}
      description={t('tools.cidr.description')}
      example={<p>{t('tools.cidr.example')}</p>}
      onClear={() => draft.clear()}
      actions={
        explained.ok ? (
          <ToolCopyButton text={resultText(explained.facts, membership)} key={draft.revision} />
        ) : null
      }
    >
      <p className="text-sm text-muted-foreground">{t('tools.cidr.limits')}</p>
      <ToolColumns
        input={
          <div className="flex flex-col gap-4">
            <ToolTextField
              id="cidr-network"
              label={t('tools.cidr.input')}
              value={cidr}
              error={explained.ok ? undefined : networkError(explained.error)}
              onChange={(value) => draft.update({ cidr: value })}
            />
            <ToolTextField
              id="cidr-member"
              label={t('tools.cidr.member')}
              value={member}
              describedBy="cidr-member-hint"
              error={
                explained.ok && explained.member && 'error' in explained.member
                  ? memberError(explained.member.error)
                  : undefined
              }
              onChange={(value) => draft.update({ member: value })}
            />
            <p id="cidr-member-hint" className="text-sm text-muted-foreground">
              {t('tools.cidr.memberHint')}
            </p>
          </div>
        }
        output={
          <ToolOutput label={t('tools.output')} live>
            {explained.ok ? (
              <div className="flex flex-col gap-3">
                <dl className="flex flex-col gap-2">
                  {(
                    [
                      ['tools.cidr.network', explained.facts.network],
                      ['tools.cidr.prefix', String(explained.facts.prefix)],
                      ['tools.cidr.first', explained.facts.first],
                      ['tools.cidr.last', explained.facts.last],
                      ['tools.cidr.count', explained.facts.count],
                      ['tools.cidr.netmask', explained.facts.netmask],
                      ['tools.cidr.broadcast', explained.facts.broadcast],
                    ] as const
                  )
                    .filter((entry) => entry[1])
                    .map(([key, value]) => (
                      <div key={key} className="flex flex-col gap-1">
                        <dt className="text-sm text-muted-foreground">{t(key)}</dt>
                        <dd className="font-mono text-sm break-all">{value}</dd>
                      </div>
                    ))}
                </dl>
                {explained.facts.family === 'ipv4' && !explained.facts.broadcast ? (
                  <p>{t('tools.cidr.noBroadcast')}</p>
                ) : null}
                {explained.facts.family === 'ipv6' ? <p>{t('tools.cidr.ipv6Last')}</p> : null}
                {membership ? <p>{membership}</p> : null}
              </div>
            ) : (
              <p>{networkError(explained.error)}</p>
            )}
          </ToolOutput>
        }
      />
    </ToolScreen>
  );
}
