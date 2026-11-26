/**
 * BlablaLink API & Character Details Gear Parser.
 */
(function (global) {
  'use strict';

  var ns = global.__NIKKE_CORE_NS = global.__NIKKE_CORE_NS || {};
  var C = ns.constants || (typeof require === 'function' ? require('./constants.js') : {});

  var TIER_VALUES = C.TIER_VALUES;
  var BLABLA_CONFIG = C.BLABLA_CONFIG || {};
  var value_to_closest_tier = C.value_to_closest_tier;

  var DEFAULT_OPTION_PREFIXES = {
    70005: 'elemental_damage',
    70006: 'hit_rate',
    70007: 'max_ammo',
    70008: 'atk',
    70009: 'charge_damage',
    70010: 'charge_speed',
    70011: 'crit_rate',
    70012: 'crit_damage',
    70013: 'def'
  };

  var DEFAULT_LEGACY_PREFIXES = {
    100100: 'elemental_damage',
    100200: 'hit_rate',
    100300: 'max_ammo',
    100400: 'atk',
    100500: 'charge_damage',
    100600: 'charge_speed',
    100700: 'crit_rate',
    100800: 'crit_damage',
    100900: 'def'
  };

  /** Decode a BlablaLink numeric option_id into [attribute, tier, value]. */
  function parse_nikke_option_id(option_id) {
    if (!option_id || option_id <= 0) return [null, 11, 0.0];

    var base_prefix = Math.floor(option_id / 100);
    var sub_id = option_id % 100;
    var attr_by_prefix = BLABLA_CONFIG.option_id_prefixes || DEFAULT_OPTION_PREFIXES;

    if (base_prefix in attr_by_prefix) {
      var attr = attr_by_prefix[base_prefix];
      var tier = Math.max(1, Math.min(15, sub_id));
      var val = (TIER_VALUES[attr] || [])[tier - 1] || 0.0;
      return [attr, tier, val];
    }

    var table_group = Math.floor(option_id / 10);
    var rank = option_id % 10;
    var group_by_table = BLABLA_CONFIG.legacy_option_prefixes || DEFAULT_LEGACY_PREFIXES;

    if (table_group in group_by_table) {
      var legAttr = group_by_table[table_group];
      var legTier = (rank === 3) ? 11 : ((rank === 2) ? 8 : 3);
      var legVal = (TIER_VALUES[legAttr] || [])[legTier - 1] || 0.0;
      return [legAttr, legTier, legVal];
    }

    return [null, 11, 0.0];
  }

  /** Parse structured, flat-option, or equips-array BlablaLink character gear payloads. */
  function parse_character_details_gear(char_data) {
    if (!char_data || typeof char_data !== 'object') return null;

    if (char_data.character_details && typeof char_data.character_details === 'object') {
      char_data = char_data.character_details;
    }
    if (char_data.gear_set && typeof char_data.gear_set === 'object') {
      char_data = char_data.gear_set;
    }
    if (char_data.data && typeof char_data.data === 'object') {
      char_data = (char_data.data.character_details && char_data.data.character_details[0])
        ? char_data.data.character_details[0]
        : char_data.data;
    }

    // Format 1: Already structured gear_set
    if (char_data.head && char_data.torso && char_data.arms && char_data.legs) {
      return char_data;
    }

    // Format 2: Flat option ID properties (from official API: head_equip_option1_id, etc.)
    var prefix_map = {
      head: 'head_equip_option',
      torso: 'torso_equip_option',
      arms: 'arm_equip_option',
      legs: 'leg_equip_option'
    };

    var hasFlatOptions = Object.values(prefix_map).some(function (p) {
      return (p + '1_id') in char_data || (p + '1') in char_data;
    });
    if (hasFlatOptions) {
      var gear_set_flat = {};
      var prefixEntries = Object.entries(prefix_map);
      for (var pe = 0; pe < prefixEntries.length; pe++) {
        var piece_key = prefixEntries[pe][0];
        var prefix = prefixEntries[pe][1];
        var flatLines = [];
        for (var slot = 1; slot <= 3; slot++) {
          var opt_id = char_data[prefix + slot + '_id'] || char_data[prefix + slot] || 0;
          var parsedFlat = parse_nikke_option_id(opt_id);
          flatLines.push({
            attribute: parsedFlat[0],
            tier: parsedFlat[1],
            value: parsedFlat[2],
            lock_type: 'none',
            is_locked: false
          });
        }
        gear_set_flat[piece_key] = { lines: flatLines };
      }
      return gear_set_flat;
    }

    // Format 3: Array of 4 equip objects (from Vue 3 / TanStack Query equips array)
    if (char_data.equips && Array.isArray(char_data.equips) && char_data.equips.length >= 4) {
      var pieces = ['head', 'torso', 'arms', 'legs'];
      var gear_set_eq = {};
      var ATTR_KWS = {
        elemental_damage: ['优越', '優越', 'elemental', '우월', '우코'],
        atk: ['攻击', '攻擊', 'atk', '공격', '공증'],
        max_ammo: ['装弹', '裝彈', 'ammunition', 'ammo', '장탄'],
        charge_speed: ['蓄力速度', 'charge speed', '차속'],
        charge_damage: ['蓄力伤害', '蓄力傷害', 'charge damage', '차댐'],
        crit_rate: ['暴击率', '暴擊率', 'crit rate', '크확'],
        crit_damage: ['暴击伤害', '暴擊傷害', 'crit damage', '크뎀'],
        hit_rate: ['命中', 'hit rate', '명중'],
        def: ['防御', '防禦', 'def', '방어']
      };

      for (var idx = 0; idx < 4; idx++) {
        var eq = char_data.equips[idx] || {};
        var lines = [];
        var buffs = eq.buffs || eq.options || [];
        for (var bi = 0; bi < buffs.length; bi++) {
          var b = buffs[bi];
          if (!b) continue;
          var optId = b.option_id || b.id || (b.functions && b.functions[0]) || 0;
          optId = parseInt(optId, 10) || 0;
          if (optId >= 100000000) {
            optId = Math.floor(optId / 100);
          }

          if (optId > 0) {
            var parsedOpt = parse_nikke_option_id(optId);
            if (parsedOpt[0]) {
              lines.push({
                attribute: parsedOpt[0],
                tier: parsedOpt[1],
                value: parsedOpt[2],
                lock_type: 'none',
                is_locked: false
              });
              continue;
            }
          }

          // Check function_details array (official game API format)
          if (b.function_details && b.function_details.length > 0) {
            var fd = b.function_details[0];
            var lvl = parseInt(fd.level, 10) || 0;
            var fVal = fd.function_value != null ? (Math.abs(fd.function_value) / 100) : 0;
            var fType = fd.function_type || '';
            var fName = fd.name_localvalues || '';

            var mAttr = null;
            if (fType.includes('ElementDmg') || fName.includes('優越') || fName.includes('优越')) mAttr = 'elemental_damage';
            else if (fType.includes('Atk') || fName.includes('攻擊') || fName.includes('攻击')) mAttr = 'atk';
            else if (fType.includes('Ammo') || fName.includes('裝彈') || fName.includes('装弹')) mAttr = 'max_ammo';
            else if (fType.includes('ChargeTime') || fName.includes('蓄力速度')) mAttr = 'charge_speed';
            else if (fType.includes('ChargeDmg') || fName.includes('蓄力傷害') || fName.includes('蓄力伤害')) mAttr = 'charge_damage';
            else if (fType.includes('CriticalDmg') || fName.includes('暴擊傷害') || fName.includes('暴击伤害')) mAttr = 'crit_damage';
            else if (fType.includes('CriticalRate') || fName.includes('暴擊率') || fName.includes('暴击率') || fName.includes('暴擊')) mAttr = 'crit_rate';
            else if (fType.includes('HitRate') || fName.includes('命中')) mAttr = 'hit_rate';
            else if (fType.includes('Defence') || fName.includes('防禦') || fName.includes('防御')) mAttr = 'def';

            if (mAttr) {
              var exactTier = lvl > 0 ? lvl : (fVal > 0 ? value_to_closest_tier(mAttr, fVal) : 11);
              var exactVal = fVal > 0 ? fVal : (TIER_VALUES[mAttr] ? TIER_VALUES[mAttr][exactTier - 1] : 0);
              lines.push({
                attribute: mAttr,
                tier: exactTier,
                value: exactVal,
                lock_type: 'none',
                is_locked: false
              });
              continue;
            }
          }

          // Fallback text/value regex
          var textDesc = b.desc || b.name || '';
          var textVal = b.value || '';
          var matchedAttr = null;
          var kwEntries = Object.entries(ATTR_KWS);
          for (var ki = 0; ki < kwEntries.length; ki++) {
            var k = kwEntries[ki][0];
            var kws = kwEntries[ki][1];
            if (kws.some(function (kw) { return textDesc.includes(kw); })) {
              matchedAttr = k;
              break;
            }
          }
          var numMatch = String(textVal || textDesc).match(/(\d+(?:\.\d+)?)\s*%/);
          var valFb = numMatch ? parseFloat(numMatch[1]) : 0;
          var tierFb = (matchedAttr && valFb > 0) ? value_to_closest_tier(matchedAttr, valFb) : 11;
          lines.push({
            attribute: matchedAttr,
            tier: tierFb,
            value: valFb,
            lock_type: 'none',
            is_locked: false
          });
        }
        while (lines.length < 3) {
          lines.push({ attribute: null, tier: 11, value: 0, lock_type: 'none', is_locked: false });
        }
        gear_set_eq[pieces[idx]] = { lines: lines.slice(0, 3) };
      }
      return gear_set_eq;
    }

    return null;
  }

  var blablaParser = {
    parse_nikke_option_id: parse_nikke_option_id,
    parse_character_details_gear: parse_character_details_gear
  };

  ns.blabla_parser = blablaParser;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = blablaParser;
  }
})(typeof window !== 'undefined' ? window : globalThis);
