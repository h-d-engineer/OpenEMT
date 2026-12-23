function mpc = matpower_7bus
%MATPOWER_7BUS  Hand-written importer test case. Not a real network, and not
%   derived from any distributed case. Each row exists to exercise one rule:
%   see tests/fixtures/README.md.
%{
A block comment holding text that must not be parsed: mpc.baseMVA = 1;
%}
mpc.version = '2';
mpc.baseMVA = 100;

%% bus data
%	bus_i	type	Pd	Qd	Gs	Bs	area	Vm	Va	baseKV	zone	Vmax	Vmin
mpc.bus = [
	10	3	0	0	0	0	1	1.04	0	345	1	1.1	0.9;	% slack
	20	2	40	10	0	0	1	1.02	0	345	1	1.1	0.9;
	30	1	90	30	2	15	1	1	0	345	1	1.1	0.9;
	40	1	60	20	0	0	1	1	0	138	1	1.1	0.9;
	50	1	25	5	0	0	1	1	0	138	1	1.1	0.9;
	60	2	10	5	-8	0	1	1.01	-30	13.8	1	1.1	0.9;
	70	4	99	99	0	0	1	1	0	345	1	1.1	0.9;	% isolated
];

%% generator data
mpc.gen = [
	10	100	0	Inf	-Inf	1.04	100	1	400	0;
	20	80	0	60	-60	1.02	100	1	150	0;
	50	12	4	10	-10	1.00	100	1	20	0;	% on a PQ bus: fixed P and Q
	60	30	0	40	-40	1.01	100	1	50	0;
	40	-15	-5	0	-5	1.00	100	1	0	-15;	% dispatchable load
	30	500	0	60	-60	1.00	100	0	500	0;	% out of service
];

%% branch data
mpc.branch = [
	10	20	0.01	0.08	0.15	250	250	250	0	0	1	-360	360;
	10	30	0.02	0.10	0.20	250	250	250	0	0	1	-360	360;
	20	30	0.01	0.09	-0.04	0	0	0	0	0	1	-360	360;	% negative charging
	30	40	0.002	0.06	0.03	200	200	200	0.94	0	1	-360	360;	% tap, charging
	40	50	0.03	0.12	0.02	100	100	100	0	0	1	-360	360;
	50	60	0.001	0.10	0	100	100	100	1.05	30	1	-360	360;	% tap, 30 deg
	20	40	0.004	0.11	0	100	100	100	0	0	1 ...
		-360	360;	% base voltages differ, no ratio
	10	40	0.01	0.01	0	0	0	0	0	0	0	-360	360;	% out of service
	30	70	0.01	0.01	0	0	0	0	0	0	1	-360	360;	% to the isolated bus
];

%% not network data: must be ignored
mpc.gencost = [
	2	0	0	3	0.01	20	0;
];
mpc.bus_name = {
	'Slack; main';
	'It''s bus 20';
	'Load';
	'Load';
	'Feeder % five';
	'Gen 60';
	'Off';
};
