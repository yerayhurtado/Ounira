import { useTranslation } from 'react-i18next';

import { useFeedback } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { useActiveFamily } from '@/features/families/active-family-provider';
import { useFamilyMembers } from '@/features/families/use-families';

import { answerEffect, canEditEvents, isCarer } from './permissions';
import type { AttendanceAnswer, FamilyEvent } from './types';

/**
 * Says that an answer was saved, and what it did besides: gave the event back to the
 * other adults, or put the person in charge of it. Wherever an answer can be given,
 * it is confirmed in the same words.
 */
export function useAnswerFeedback(event: FamilyEvent): (answer: AttendanceAnswer) => void {
  const { t } = useTranslation();
  const feedback = useFeedback();
  const { userId } = useSignedInUser();
  const { families } = useActiveFamily();
  const members = useFamilyMembers(event.familyId);

  const membership = families.find((family) => family.id === event.familyId);
  // The adults the database asks when an event is left with nobody in charge.
  const othersCanTakeIt = (members.data ?? []).some(
    (member) => member.userId !== userId && isCarer(member) && canEditEvents(member),
  );

  return (answer) => {
    const effect = answerEffect(event, answer, membership, userId);
    feedback.notify(
      t('events.done.answered'),
      effect === 'takesCharge'
        ? t('events.done.inCharge')
        : effect === 'givesBack' && othersCanTakeIt
          ? t('events.done.othersAsked')
          : undefined,
    );
  };
}
