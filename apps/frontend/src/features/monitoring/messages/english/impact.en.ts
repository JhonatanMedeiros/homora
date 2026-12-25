/** Failure impact: likely causes, the evidence for and against them and what they affect. */
export const en = {
  'impact.title': 'Failure impact',
  'impact.hint':
    'What may be behind the failures, from the records you made and the connectivity references. Every cause is an inference.',
  'impact.incidentTitle': 'Likely causes and impact',
  'impact.failed': 'The failure impact could not be read.',
  'impact.loading': 'Reading what is failing',
  'impact.none': 'Nothing is failing right now.',
  'impact.noneConfirmed': 'No failure is confirmed.',
  'impact.noCause': 'What is recorded does not point to a cause.',
  'impact.readOnly': 'This only reads what was recorded. It changes no alert, incident or state.',
  'impact.probable': 'Probable cause (inferred)',
  'impact.possible': 'Possible cause (inferred)',
  'impact.kind.equipment': 'Equipment',
  'impact.kind.dependency': 'Failing dependency',
  'impact.internet': 'The internet connection of the Homora server',
  'impact.localNetwork': 'The local network of the Homora server',
  'impact.supporting': 'Evidence for',
  'impact.contrary': 'Evidence against',
  'impact.noContrary': 'Nothing recorded speaks against it.',
  'impact.notKnown': 'Not known',
  'impact.affected': 'Affected: {count}',
  'impact.affected_one': 'Affected: {count}',
  'impact.affected_other': 'Affected: {count}',
  'impact.unexplained': 'No recorded common cause: {count} failures',
  'impact.unexplained_one': 'No recorded common cause: {count} failure',
  'impact.unexplained_other': 'No recorded common cause: {count} failures',
  'impact.unrelated':
    '{count} other failures from the same moment have no recorded relation with this one.',
  'impact.unrelated_one':
    '{count} other failure from the same moment has no recorded relation with this one.',
  'impact.unrelated_other':
    '{count} other failures from the same moment have no recorded relation with this one.',
  'impact.state.down': 'Failing',
  'impact.state.held': 'Not judged: connectivity lost',
  'impact.state.up': 'Answering',
  'impact.state.unknown': 'Unknown',
  'impact.runsOn': 'Where it runs:',
  'impact.path': 'Path:',
  'impact.relation.depends-on': 'depends on',
  'impact.relation.linked-to': 'linked to',
  'impact.relation.runs-on': 'runs on',
  'impact.relation.wireless': 'connected by Wi-Fi to',
  'impact.relation.reached-through': 'reached through',
  'impact.support.reference-failed': 'The connectivity reference {name} did not answer.',
  'impact.support.checks-held':
    '{count} checks were held because connectivity references were down.',
  'impact.support.checks-held_one':
    '{count} check was held because connectivity references were down.',
  'impact.support.checks-held_other':
    '{count} checks were held because connectivity references were down.',
  'impact.support.indicator-failed': '{name}, its availability indicator, failed.',
  'impact.support.dependency-failed': '{name} was already failing.',
  'impact.support.dependency-failed-near': '{name} failed around the same time.',
  'impact.support.failed-together': '{count} things on it failed within minutes of each other.',
  'impact.support.failed-together_one': '{count} thing on it failed within minutes.',
  'impact.support.failed-together_other':
    '{count} things on it failed within minutes of each other.',
  'impact.against.reference-answered': 'The connectivity reference {name} answered.',
  'impact.against.reference-recovered': 'The connectivity reference {name} is answering again.',
  'impact.against.indicator-answered': 'Its availability indicator {name} kept answering.',
  'impact.against.neighbor-answered': '{name} kept answering.',
  'impact.against.others': '{count} others kept answering.',
  'impact.against.others_one': '{count} other kept answering.',
  'impact.against.others_other': '{count} others kept answering.',
  'impact.unknown.reference-stale': 'The reference {name} has not been checked recently.',
  'impact.unknown.reference-no-reading': 'The reference {name} has no check from that moment.',
  'impact.unknown.indicator-missing': 'It has no availability indicator.',
  'impact.unknown.indicator-stale': 'Its indicator {name} has not been checked recently.',
  'impact.unknown.indicator-no-reading': 'Its indicator {name} has no check from that moment.',
  'impact.unknown.link-undated':
    'A link used here has no start date: it is the record as it is today.',
  'impact.unknown.order-unclear':
    'Checks are periodic, so it cannot be told whether it was failing before everything it affects.',
  'impact.unknown.loop': 'These records form a loop, so which one failed first cannot be told.',
  'impact.gaps': 'What this cannot tell',
  'impact.gap.unrecorded-relations': 'Relations nobody recorded are not seen.',
  'impact.gap.no-references':
    'No probe is marked as a connectivity reference, so your connection cannot be judged.',
  'impact.gap.current-records':
    'Reference marks and addresses are read as they are today. A link with no date counts only while the failure is still going.',
  'impact.gap.outside-retention': 'Checks from that time are no longer kept.',
  'impact.gap.stale-failures': 'Some open incidents have not been checked recently.',
  'impact.gap.stale-references':
    'A connectivity reference has not been checked recently and was not weighed.',
  'impact.gap.stale-checks':
    'Some checks are not recent, so something may have failed since they were read.',
  'impact.gap.measurement-held':
    'Homora could not tell failed services from a failed measurement, so some failures are held back and not listed.',
  'impact.gap.truncated': 'Not everything is listed.',
  'impact.openProbes': 'Open probes',
} as const;
