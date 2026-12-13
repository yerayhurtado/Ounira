import type { TFunction } from 'i18next';

import type { FieldIssue } from './rules';

export function fieldIssueMessage(t: TFunction, issue: FieldIssue | null): string | undefined {
  if (issue === null) {
    return undefined;
  }
  switch (issue.kind) {
    case 'required':
      return t('validation.required');
    case 'invalidEmail':
      return t('validation.invalidEmail');
    case 'invalidCode':
      return t('validation.invalidCode', { length: issue.length });
    case 'tooShort':
      return t('validation.tooShort', { min: issue.min });
    case 'tooLong':
      return t('validation.tooLong', { max: issue.max });
  }
}
