// Written by scripts/index-models.ts.
import type { Mechanism } from "../mech/kit";
import m_joint from "./joint";
import m_bearing from "./bearing";
import m_lever from "./lever";
import m_balance from "./balance";
import m_catapult from "./catapult";
import m_wheel from "./wheel";
import m_wheels from "./wheels";
import m_diff from "./diff";
import m_belt from "./belt";
import m_xbelt from "./xbelt";
import m_gear from "./gear";
import m_gearup from "./gearup";
import m_idler from "./idler";
import m_ladder from "./ladder";
import m_gear2 from "./gear2";
import m_odometer from "./odometer";
import m_clock from "./clock";
import m_clutch from "./clutch";
import m_bevel from "./bevel";
import m_drill from "./drill";
import m_turntable from "./turntable";
import m_differential from "./differential";
import m_guide from "./guide";
import m_rack from "./rack";
import m_slowrack from "./slowrack";
import m_twinrack from "./twinrack";
import m_parallel from "./parallel";
import m_scissor from "./scissor";
import m_crank from "./crank";
import m_scotch from "./scotch";
import m_toggle from "./toggle";
import m_fourbar from "./fourbar";
import m_drocker from "./drocker";
import m_dcrank from "./dcrank";
import m_pcrank from "./pcrank";
import m_watt from "./watt";
import m_cheby from "./cheby";
import m_peaucellier from "./peaucellier";
import m_pantograph from "./pantograph";
import m_cam from "./cam";
import m_geneva from "./geneva";
import m_ratchet from "./ratchet";
import m_claw from "./claw";
import m_linkgrip from "./linkgrip";
import m_flap from "./flap";
import m_sorter from "./sorter";
import m_ackermann from "./ackermann";
import m_bogie from "./bogie";
import m_lambda from "./lambda";
import m_arm2 from "./arm2";

export const MECHANISMS: Mechanism[] = [
  m_joint,
  m_bearing,
  m_lever,
  m_balance,
  m_catapult,
  m_wheel,
  m_wheels,
  m_diff,
  m_belt,
  m_xbelt,
  m_gear,
  m_gearup,
  m_idler,
  m_ladder,
  m_gear2,
  m_odometer,
  m_clock,
  m_clutch,
  m_bevel,
  m_drill,
  m_turntable,
  m_differential,
  m_guide,
  m_rack,
  m_slowrack,
  m_twinrack,
  m_parallel,
  m_scissor,
  m_crank,
  m_scotch,
  m_toggle,
  m_fourbar,
  m_drocker,
  m_dcrank,
  m_pcrank,
  m_watt,
  m_cheby,
  m_peaucellier,
  m_pantograph,
  m_cam,
  m_geneva,
  m_ratchet,
  m_claw,
  m_linkgrip,
  m_flap,
  m_sorter,
  m_ackermann,
  m_bogie,
  m_lambda,
  m_arm2,
];
