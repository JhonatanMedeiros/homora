import { Download, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { configTransfer, type ShareReview } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@homora/ui/card';
import { CheckboxLabel } from '@/components/checkbox-label';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n';
import { api } from '@/lib/api-client';

type Choices = {
  hideHosts: boolean;
  removeText: boolean;
  widgets: boolean;
  css: boolean;
  monitoring: boolean;
};
const NONE: Choices = {
  hideHosts: false,
  removeText: false,
  widgets: false,
  css: false,
  monitoring: false,
};
const CHOICES = ['hideHosts', 'removeText', 'widgets', 'css', 'monitoring'] as const;

/** The same query reviews the copy and downloads it, so the review is of the file you get. */
function queryOf(choices: Choices) {
  const omit = (['widgets', 'css', 'monitoring'] as const).filter((key) => choices[key]);
  return [
    'share=true',
    ...(choices.hideHosts ? ['hideHosts=true'] : []),
    ...(choices.removeText ? ['removeText=true'] : []),
    ...(omit.length > 0 ? [`omit=${omit.join(',')}`] : []),
  ].join('&');
}

function Review({ review }: { review: ShareReview }) {
  const removed = review.removed;
  return (
    <div className="flex flex-col gap-3" role="status">
      <p className="text-sm">
        {t('shareCopy.summary', {
          credentials: review.changed.credentials,
          query: review.changed.query,
          fragment: review.changed.fragment,
          host: review.changed.host,
          descriptions: removed.descriptions,
        })}
      </p>
      {review.functionLost.length === 0 ? (
        <p className="text-sm">{t('shareCopy.noneLost')}</p>
      ) : (
        <>
          <p className="text-sm font-medium">{t('shareCopy.lost')}</p>
          <ul className="flex flex-col gap-1 text-sm">
            {review.functionLost.map((item) => (
              <li key={`${item.name}:${item.field}`} className="break-words">
                {t('shareCopy.lostItem', {
                  name: item.name,
                  field:
                    item.field === 'link' && item.linkName
                      ? t('shareCopy.field.linkNamed', { name: item.linkName })
                      : t(`shareCopy.field.${item.field}`),
                  changes: item.changes.map((change) => t(`shareCopy.change.${change}`)).join(', '),
                })}
              </li>
            ))}
          </ul>
          {review.functionLostTruncated && (
            <p className="text-xs text-muted-foreground">{t('shareCopy.truncated')}</p>
          )}
        </>
      )}
      <p className="text-xs text-muted-foreground">{t('shareCopy.notDetected')}</p>
    </div>
  );
}

/** A copy to hand to someone else: reviewed before it leaves, never promising to find every secret. */
export function ShareCopyCard() {
  const [choices, setChoices] = useState<Choices>(NONE);
  // The review keeps the query it was made for: the download is built from it, not from the boxes.
  const [reviewed, setReviewed] = useState<{ query: string; review: ShareReview } | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const query = queryOf(choices);
  const currentQuery = useRef(query);
  useEffect(() => {
    currentQuery.current = query;
  }, [query]);
  const review = reviewed?.review ?? null;
  function choose(key: keyof Choices, value: boolean) {
    setChoices({ ...choices, [key]: value });
    // The review described other choices.
    setReviewed(null);
  }
  async function run() {
    const asked = query;
    setState('loading');
    setReviewed(null);
    try {
      const answer = await api.request(configTransfer.shareReview, {
        query: Object.fromEntries(new URLSearchParams(asked)),
      });
      // An answer for choices that are no longer the ones on screen is not shown.
      if (currentQuery.current === asked) setReviewed({ query: asked, review: answer });
      setState('idle');
    } catch {
      setState('error');
    }
  }
  return (
    <section aria-labelledby="share-title">
      <Card>
        <CardHeader>
          <SectionTitle id="share-title">{t('shareCopy.title')}</SectionTitle>
          <CardDescription>{t('shareCopy.hint')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm">{t('shareCopy.always')}</p>
          <div className="flex flex-col items-start">
            {CHOICES.map((key) => (
              <CheckboxLabel
                key={key}
                id={`share-${key}`}
                checked={choices[key]}
                disabled={state === 'loading'}
                onChange={(value) => choose(key, value)}
              >
                {t(`shareCopy.choice.${key}`)}
              </CheckboxLabel>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            disabled={state === 'loading'}
            onClick={() => void run()}
          >
            {state === 'loading' && (
              <LoaderCircle className="animate-spin" data-icon="inline-start" />
            )}
            {t('shareCopy.review')}
          </Button>
          {state === 'error' && <p role="alert">{t('shareCopy.error')}</p>}
          {review && <Review review={review} />}
        </CardContent>
        {reviewed && (
          <CardFooter className="flex flex-wrap gap-2">
            {(['yaml', 'json'] as const).map((format) => (
              <Button key={format} asChild variant="outline">
                <a href={`/api/config/export?${reviewed.query}&format=${format}`} download>
                  <Download data-icon="inline-start" />
                  {t(format === 'yaml' ? 'shareCopy.downloadYaml' : 'shareCopy.downloadJson')}
                </a>
              </Button>
            ))}
          </CardFooter>
        )}
      </Card>
    </section>
  );
}
