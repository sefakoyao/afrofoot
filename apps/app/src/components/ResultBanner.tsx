import { getTranslations } from 'next-intl/server';

/**
 * Shows the outcome of a form post that redirected with ?result=<key> (keys under the given namespace).
 * Only listed keys are shown, so an unknown or forged value shows nothing.
 */
const KEYS = {
  staffPage: { ok: ['s_added', 's_saved', 's_show', 's_hide', 's_archive', 's_restore'],
    err: ['s_error', 's_invalid', 's_notReady', 's_name', 's_title', 's_email', 's_phone', 's_photoType', 's_photoSize', 's_storage', 's_linked', 's_noStaff'] },
  sponsorsPage: { ok: ['p_added', 'p_saved', 'p_show', 'p_hide', 'p_delete'],
    err: ['p_error', 'p_invalid', 'p_notReady', 'p_name', 'p_url', 'p_year', 'p_description', 'p_mainTaken', 'p_logoType', 'p_logoSize', 'p_storage'] },
  media: { ok: ['m_added', 'm_saved', 'm_removed'], err: ['m_error', 'm_invalid', 'm_notReady', 'm_noFile', 'm_tooMany', 'm_type', 'm_size', 'm_storage', 'm_title', 'm_someAdded'] },
  awardsPage: { ok: ['a_added', 'a_saved', 'a_show', 'a_hide', 'a_delete'],
    err: ['a_error', 'a_invalid', 'a_notReady', 'a_title', 'a_by', 'a_recipient', 'a_description', 'a_year', 'a_credit', 'a_photoType', 'a_photoSize', 'a_storage'] },
  oinv: { ok: ['o_contactAdded', 'o_contactSaved', 'o_modelAdded', 'o_modelSaved', 'o_archived', 'o_restored', 'o_created', 'o_paid', 'o_unpaid', 'o_cancelled', 'o_language'],
    err: ['o_error', 'o_notReady', 'o_duplicate', 'o_invalid', 'o_notAllowed', 'o_name', 'o_country', 'o_businessId', 'o_vatId', 'o_email', 'o_phone', 'o_description', 'o_amount', 'o_vat', 'o_terms', 'o_date', 'o_contact', 'o_quantity', 'o_noLines', 'o_numberRef', 'o_reference', 'o_needs0086'] },
  jri: { ok: ['ji_saved'], err: ['ji_invalid', 'ji_error', 'ji_notAllowed'] },
  precs: { ok: ['pr_archived', 'pr_restored', 'pr_deleted', 'pr_faSaved', 'pr_faCleared'], err: ['pr_invalid', 'pr_confirm', 'pr_error', 'pr_notReady', 'pr_hasHistory', 'pr_hasAccount', 'pr_notAllowed', 'pr_faFormat', 'pr_faTaken'] },
  content: { ok: [], err: ['r_error', 'r_notReady'] },
  teams: {
    ok: ['r_seasonCreated', 'r_currentSet', 'r_teamCreated', 'r_playerAdded', 'r_playersAdded', 'r_objectivesSaved', 'r_teamUpdated', 'r_saved', 'r_playerRemoved', 'r_coachAdded', 'r_coachRemoved'],
    err: ['r_invalid', 'r_name', 'r_dates', 'r_duplicate', 'r_notAllowed', 'r_error', 'r_shirt', 'r_shirtTaken', 'r_shirtNotInSet', 'r_noName', 'r_playersAddedSome', 'r_pickNone'],
  },
  inv: {
    ok: ['r_billingSaved', 'r_planCreated', 'r_saved', 'r_membershipAdded', 'r_autoOn', 'r_autoOff', 'r_markedPaid', 'r_pastDueAdded', 'r_pastDueRemoved', 'r_balanceCreated', 'r_partRecorded', 'r_receiptDeleted', 'r_cancelled', 'r_cancelledStopped', 'r_reopened'],
    err: ['r_planNobody', 'r_groupConfirm', 'r_groupChanged', 'r_groupEmpty', 'r_invalid', 'r_error', 'r_duplicate', 'r_notAllowed', 'r_billing', 'r_businessId', 'r_iban', 'r_bic', 'r_email', 'r_terms', 'r_days', 'r_month', 'r_interest', 'r_planName', 'r_price', 'r_date', 'r_noSeason', 'r_pastDueAmount', 'r_pastDueText', 'r_pastDuePaid', 'r_balancePlayer', 'r_balanceEmpty', 'r_partAmount', 'r_partDate', 'r_cancelReason', 'r_cancelPaid', 'r_cancelMobilePay'],
  },
  coach: {
    ok: ['r_sessionCreated', 'r_sessionsCreated', 'r_sessionCancelled', 'r_attendanceSaved', 'r_replyBySaved'],
    err: ['r_invalid', 'r_error', 'r_title', 'r_date', 'r_time', 'r_endAfterStart', 'r_repeat', 'r_notYourTeam', 'r_cancelled', 'r_tooEarly', 'r_replyByLate'],
  },
  match: {
    ok: ['r_goalsSaved', 'r_matchCreated', 'r_protocolSaved', 'r_planSaved', 'r_styleApplied', 'r_lineupSaved', 'r_published', 'r_unpublished', 'r_evAdded', 'r_evVoided', 'r_kickoff', 'r_half_time', 'r_second_half', 'r_full_time'],
    err: ['r_invalid', 'r_error', 'r_notYourTeam', 'r_opponent', 'r_division', 'r_date', 'r_time', 'r_protocolTimes', 'r_planLong', 'r_lineupInvalid', 'r_lineupLocked', 'r_notRoster', 'r_rotationInvalid',
      'r_goalsEarly', 'r_goalsInvalid', 'r_evInvalid', 'r_evPlayer', 'r_evNotSquad', 'r_evNotOnPitch', 'r_evAlreadyPlayed', 'r_evOnlySub', 'r_evFinished', 'r_phaseOrder'],
  },
  fed: {
    ok: ['r_synced', 'r_disabled', 'r_linked', 'r_hidden', 'r_shown', 'r_streamSaved', 'r_streamRemoved', 'r_channelSaved', 'r_channelRemoved', 'r_livePostsOn', 'r_livePostsOff', 'r_valueSaved', 'r_recordingSaved', 'r_recordingHidden', 'r_recordingShown', 'r_tasoHidden', 'r_tasoShown'],
    err: ['r_noKey', 'r_refused', 'r_failed', 'r_settings', 'r_error', 'r_taken', 'r_invalid', 'r_streamLink', 'r_streamNotReady', 'r_notAllowed', 'r_channelBad', 'r_channelNotFound', 'r_valueBad'],
  },
  places: {
    ok: ['r_created', 'r_saved', 'r_hidden', 'r_shown', 'r_deleted', 'r_photoSaved', 'r_photoRemoved'],
    err: ['r_invalid', 'r_duplicate', 'r_inUse', 'r_notAllowed', 'r_error', 'r_photoPick', 'r_photoError'],
  },
  events: {
    ok: ['e_created', 'e_cancelled', 'e_restored', 'e_trainingCreated', 'e_madeTraining', 'e_matchCreated', 'e_signedIn', 'e_signedOut', 'e_replyCleared', 'e_attendeeAdded', 'e_guestRemoved', 'e_updated', 'e_signupRemoved'],
    err: ['e_invalid', 'e_error', 'e_title', 'e_date', 'e_time', 'e_end', 'e_long', 'e_meet', 'e_location', 'e_notYours', 'e_team', 'e_division', 'e_sameDay', 'e_attendeeMissing', 'e_attendeeTwice', 'e_notInstalled', 'e_closes', 'e_limit', 'e_done', 'e_hasSignups', 'e_focusLong'],
  },
  contract: {
    ok: ['r_created', 'r_saved', 'r_sent', 'r_countersigned', 'r_cancelled', 'r_terminated', 'r_deleted', 'r_templateSaved', 'r_signed', 'r_declined', 'r_settingsSaved', 'r_refilled'],
    err: ['r_invalid', 'r_error', 'r_dates', 'r_blanks', 'r_refilledBlanks', 'r_overlap', 'r_notAllowed', 'r_name', 'r_tick', 'r_gone', 'r_noPlayer', 'r_reason', 'r_minorAnswer', 'r_guardian', 'r_guardianName', 'r_guardianRelation', 'r_guardianPhone', 'r_guardianEmail', 'r_guardianSign', 'r_guardianSelf', 'r_birth', 'r_minorNotReady'],
  },
  social: {
    ok: ['s_settingsSaved', 's_posted', 's_retrying', 's_cancelled', 's_marked', 's_removed', 's_removedUnpublished', 's_liveWaiting'],
    err: ['s_link', 's_manualNotReady', 's_invalid', 's_error', 's_notAllowed', 's_noService', 's_failed', 's_busy', 's_removeFailed', 's_removeConfirm'],
  },
  train: { ok: ['p_saved', 'p_removed'], err: ['p_invalid', 'p_notYours', 'p_error'] },
  bday: { ok: ['b_sent', 'b_guardian'], err: ['b_error', 'b_text', 'b_already', 'b_noEmail'] },
  acc: { ok: ['i_created', 'i_emailed', 'i_renewed', 'i_cancelled'], err: ['i_error', 'i_name', 'i_email', 'i_hasAccount', 'i_gone', 'i_noEmail'] },
  req: {
    ok: ['a_emailed', 'a_chatKept', 'r_saved', 'a_invited', 'a_declined'],
    err: ['a_errBody', 'a_errSubject', 'a_notReady', 'a_noEmail', 'r_notAllowed', 'r_invalid', 'r_error', 'r_gone'],
  },
  signin: {
    ok: ['r_passwordSent', 'r_confirmationSent', 'r_alreadyConfirmed', 'r_exempted'],
    err: ['r_invalid', 'r_error', 'r_noEmail', 'r_tooMany', 'r_dates'],
  },
  opp: {
    ok: ['r_added', 'r_renamed', 'r_hidden', 'r_shown'],
    err: ['r_invalid', 'r_error', 'r_duplicate', 'r_notAllowed', 'r_name'],
  },
  tasks: {
    ok: ['t_added', 't_assigned', 't_opened', 't_removed', 't_typeAdded', 't_typeHidden', 't_typeShown', 't_saved', 't_claimed', 't_released'],
    err: ['t_invalid', 't_error', 't_notAllowed', 't_hold', 't_taken', 't_notInTeam', 't_started', 't_name', 't_icon', 't_typeExists'],
  },
  shirt: {
    ok: ['r_requested', 'r_withdrawn', 'r_approved', 'r_declined', 'r_released', 'r_setSaved'],
    err: ['r_paperwork', 'r_keeper', 'r_pick', 'r_taken', 'r_notAllowed', 'r_error', 'r_gone', 'r_notInSet', 'r_setInvalid'],
  },
  fin: {
    ok: ['r_budgetSaved', 'r_expenseAdded', 'r_expenseDeleted'],
    err: ['r_invalid', 'r_error', 'r_amount', 'r_date', 'r_text', 'r_vat', 'r_needs0092', 'r_receiptTwice'],
  },
  perm: {
    ok: ['p_saved', 'p_madePlayerCoach'],
    err: ['p_invalid', 'p_error', 'p_notCoach', 'p_notInstalled', 'p_notAllowed', 'p_dbOld', 'p_noPlayerCoachRole'],
  },
  merge: {
    ok: ['m_merged', 'm_deleted'],
    err: ['m_notReady', 'm_setup', 'm_contracts', 'm_invalid', 'm_confirm', 'm_confirmDelete', 'm_hasHistory', 'm_selfDelete', 'm_notShared', 'm_notAllowed', 'm_adminOnlySuper', 'm_self', 'm_gone', 'm_error'],
  },
  mquiz: { ok: [], err: ['m_error', 'm_none', 'm_answerAll'] },
  quizAdmin: {
    ok: ['r_added', 'r_saved', 'r_deleted'],
    err: ['r_invalid', 'r_error', 'r_gone', 'r_questionEn', 'r_optionEn', 'r_options', 'r_answer', 'r_explainEn'],
  },
} as const;

export async function ResultBanner({ ns, result }: { ns: keyof typeof KEYS; result: unknown }) {
  const key = typeof result === 'string' ? result : '';
  const t = await getTranslations(ns);
  if ((KEYS[ns].ok as readonly string[]).includes(key)) return <p role="status" className="rounded-card bg-accent/15 p-3 font-semibold text-pitch">{t(key as never)}</p>;
  if ((KEYS[ns].err as readonly string[]).includes(key)) return <p role="alert" className="rounded-card bg-danger/10 p-3 font-semibold text-danger">{t(key as never)}</p>;
  return null;
}
