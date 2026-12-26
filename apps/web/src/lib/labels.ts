/** Build a plain { key: text } object from the site translations so client components get their text as props. */
export function pick(t: (key: string) => string, keys: readonly string[]): Record<string, string> {
  return Object.fromEntries(keys.map((k) => [k, t(k)]));
}

export const FORM_KEYS = [
  'none', 'position_gk', 'position_df', 'position_mf', 'position_fw', 'tr_first', 'tr_last', 'tr_dob', 'tr_pos', 'tr_prev', 'tr_url', 'tr_url_h',
  'tr_email', 'tr_phone', 'tr_g', 'tr_gn', 'tr_gp', 'tr_msg', 'tr_consent', 'tr_send', 'tr_ok', 'tr_req', 'tr_e_req', 'tr_e_mail', 'tr_e_url', 'tr_e_age',
  'tr_e_g', 'tr_e_c', 'tr_visa_h', 'tr_visa', 'tr_fi', 'tr_e_fi', 'ph_hint', 'ph_err', 'ph_zero', 'dp_open', 'dp_today', 'dp_clear', 'dp_prev', 'dp_next', 'dp_month', 'dp_year', 'dp_close',
  'en_s1', 'en_s2', 'en_s3', 'en_s4', 'en_nat', 'en_addr', 'en_city', 'en_plan', 'en_terms', 'en_priv', 'priv_read', 'en_photo', 'en_pub', 'en_next', 'en_back',
  'en_submit', 'en_done_h', 'en_done', 'en_sum', 'en_e_plan', 'en_e_terms', 'en_step', 'per_m', 'per_q', 'per_y', 'm_mp', 'm_wire', 'm_inv', 'pay_method',
  'rc_title', 'rc_ask', 'rc_new', 'rc_lead', 'rc_wrong', 'rc_missing', 'rc_expired', 'rc_fast', 'rc_unavailable',
  'rc_item_ball', 'rc_item_boot', 'rc_item_whistle', 'rc_item_goal', 'rc_item_cone', 'rc_item_shirt', 'rc_item_trophy', 'rc_item_flag', 'rc_item_gloves',
  'ct_name', 'ct_topic', 'ct_t_g', 'ct_t_j', 'ct_t_p', 'ct_t_m', 'ct_send', 'ct_ok', 'ct_err',
  'inv_plan', 'inv_o_m', 'inv_o_q', 'inv_o_y', 'inv_phone', 'inv_player', 'inv_addr', 'inv_zip', 'inv_city', 'inv_ref', 'inv_consent', 'inv_send', 'inv_ok', 'inv_err',
  'sp_company', 'sp_contact', 'sp_pkg', 'sp_send', 'sp_ok', 'sp_err',
  'tr_date', 'tr_date_any', 'tr_e_date',
  'es_first', 'es_last', 'es_email', 'es_phone', 'es_note', 'es_send', 'es_ok', 'es_full', 'es_closed', 'es_err',
  'ji_cname', 'ji_year', 'ji_year_h', 'ji_gender', 'ji_gender_h', 'ji_grp', 'ji_grp_mixed', 'ji_grp_girls', 'ji_grp_boys', 'ji_grp_ask', 'ji_g_none', 'ji_g_girl', 'ji_g_boy', 'ji_gname', 'ji_lang',
  'ji_l_fi', 'ji_l_en', 'ji_l_fr', 'ji_l_ar', 'ji_trial', 'ji_help', 'ji_msg', 'ji_privacy', 'ji_send', 'ji_ok', 'ji_err', 'ji_e_year', 'ji_e_gender',
  'ji_s1', 'ji_s2', 'ji_s3', 'ji_shirt', 'ji_e_name', 'ji_e_gname', 'ji_done_h', 'ji_more', 'ji_more_h', 'jr_regH',
  'jr_hm_hi', 'jr_w1', 'jr_w2', 'jr_w3', 'jr_w4', 'jr_tag',
] as const;

/** Juniors page: the group at a glance, how it starts, get involved. */
export const JUNIOR_KEYS = [
  'jr_f_age', 'jr_f_age_v', 'jr_grp1', 'jr_grp1_b', 'jr_grp1_v', 'jr_grp2', 'jr_grp2_b', 'jr_grp2_v', 'jr_grp3', 'jr_grp3_b', 'jr_grp3_v', 'jr_f_where', 'jr_f_where_v', 'jr_f_when', 'jr_f_when_v', 'jr_f_fee', 'jr_f_fee_v', 'jr_f_lang', 'jr_f_lang_v',
  'jr_gl_born', 'jr_gl_tapY', 'jr_gl_winter', 'jr_gl_summer', 'jr_gl_hall', 'jr_gl_turf', 'jr_gl_week', 'jr_gl_feeQ', 'jr_gl_child1', 'jr_gl_child2', 'jr_gl_fee1', 'jr_gl_fee2',
  'jr_kit1', 'jr_kit1_v', 'jr_kit2', 'jr_kit2_v', 'jr_kit3', 'jr_kit3_v', 'jr_kit4', 'jr_kit4_v', 'jr_kit5', 'jr_kit5_v', 'jr_kit6', 'jr_kit6_v', 'jr_kitFee', 'jr_kit_club', 'jr_kit_shop', 'jr_kit_count', 'jr_kit_full',
  'jr_tk_home', 'jr_tk_away', 'jr_tk_kh', 'jr_tk_ka', 'jr_tk_back', 'jr_tk_front', 'jr_tk_sf', 'jr_tk_sb', 'jr_tk_name', 'jr_tk_ph', 'jr_tk_hint', 'jr_tk_pick', 'jr_tk_note', 'jr_tk_glove',
  'jr_step1', 'jr_step1_s', 'jr_step1_v', 'jr_step2', 'jr_step2_s', 'jr_step2_v', 'jr_step3', 'jr_step3_s', 'jr_step3_v', 'jr_step4', 'jr_step4_s', 'jr_step4_v',
  'jr_st_pass', 'jr_st_back', 'jr_v1', 'jr_v1_v', 'jr_v2', 'jr_v2_v', 'jr_v3', 'jr_v3_v', 'jr_v4', 'jr_v4_v',
  'jr_r1', 'jr_r2', 'jr_r3', 'jr_r4', 'jr_c1', 'jr_c2', 'jr_c3', 'jr_c4',
  'jr_sf_btn', 'jr_sf_done', 'jr_sf1', 'jr_sf1_v', 'jr_sf2', 'jr_sf2_v', 'jr_sf3', 'jr_sf3_v', 'jr_sf4', 'jr_sf4_v',
] as const;

export const FEE_KEYS = [
  'fd_age', 'fd_a1', 'fd_a2', 'fd_a3', 'fd_a4', 'fd_lic', 'fd_ins', 'fd_b1', 'fd_b2', 'fd_b3', 'fd_i1', 'fd_i3', 'fd_i4', 'fd_o1', 'fd_o2', 'fd_o3', 'fd_o4', 'fd_o5',
  'fd_note', 'fd_link', 'fd_seelist', 'fd_conf', 'fd_ver', 'fd_yr', 'fd_tbl_note', 'fdr_2020', 'fdr_2015', 'fdr_0911', 'fdr_oth', 'fdr_am', 'fdr_ct',
] as const;
