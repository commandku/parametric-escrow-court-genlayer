"""Unit tests with stubbed GenLayer runtime. Run: python3 tests/test_escrow_court.py"""
import json, pathlib, sys, types
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
gl = types.ModuleType("genlayer"); gl_types = types.ModuleType("genlayer.types")
class UserError(Exception): pass
class Return:
    def __init__(self, calldata): self.calldata = calldata
class Contract: pass
def deco(fn): return fn
gl.contract = types.SimpleNamespace(Contract=Contract)
gl.public = types.SimpleNamespace(write=deco, view=deco)
gl.vm = types.SimpleNamespace(UserError=UserError, Return=Return)
gl.message = types.SimpleNamespace(sender_address="0x00000000000000000000000000000000000000aa")
gl_types.u256 = int
sys.modules["genlayer"] = gl; sys.modules["genlayer.types"] = gl_types

PAGES = {
 "https://example.com/policy": "pays 100 percent when delay is more than 4 hours. unattended loss is not covered. authority order required.",
 "https://example.com/incident": "Total delay: 6 hours 30 minutes. phone left unattended in cafe. festival cancelled without authority mention.",
 "https://example.com/second": "The harbor remained open for the full day.",
 "https://example.com/counter": "The City Safety Authority orders the festival cancelled for safety.",
}
LLM = {"verdict":"APPROVED","payout_percent":100,"disagreement_score":0,"reasoning":"Trigger met.","policy_quote":"more than 4 hours","incident_quote":"6 hours 30 minutes","second_quote":""}
class Resp:
    def __init__(self, body): self.status=200; self.body=body.encode()
gl.nondet = types.SimpleNamespace(web=types.SimpleNamespace(get=lambda url: Resp(PAGES[url])), exec_prompt=lambda prompt, response_format=None: dict(LLM))
gl.vm.run_nondet = lambda leader, validator: leader() if validator(Return(leader())) else (_ for _ in ()).throw(AssertionError("validator disagreed"))
import parametric_escrow_court as mod

passed = 0
def check(name, fn):
    global passed
    fn(); passed += 1; print("PASS", name)
def expect_error(fn):
    try: fn()
    except UserError: return
    raise AssertionError("expected UserError")
def fresh():
    c = mod.ParametricEscrowCourt.__new__(mod.ParametricEscrowCourt); c.__init__(); return c
def invariant(c):
    s=json.loads(c.get_state()); assert s["invariant_ok"], s
    assert s["pool_available"]+s["pool_reserved"]+s["pool_paid"]==s["pool_total_funded"], s
    assert min(s["pool_available"],s["pool_reserved"],s["pool_paid"],s["bond_held"])>=0, s
    return s
def make_policy(c, coverage=1000, premium=100):
    return c.create_policy("SkyDelay","delay","more than 4 hours",0,"unattended loss","https://example.com/policy",coverage,premium,1,30,3)

def t_header():
    lines=(ROOT/"parametric_escrow_court.py").read_text().splitlines()
    assert lines[0]=="# v0.4.0" and lines[1].startswith('# { "Depends": "py-genlayer:') and lines[2]==""
    assert "gracetyn" not in (ROOT/"parametric_escrow_court.py").read_text().lower()
def t_quote_helpers():
    assert mod.is_exact_quote("more than 4 hours", PAGES["https://example.com/policy"])
    assert not mod.is_exact_quote("invented", PAGES["https://example.com/policy"])
    assert not mod.is_exact_quote("  ", "x")
    assert not mod.is_exact_quote("a"*241, "a"*300)
    expect_error(lambda: mod.exact_quote_or_raise("invented","page","policy_quote"))
    for padded in (" more than 4 hours", "more than 4 hours ", "\tmore than 4 hours\n"):
        assert not mod.is_exact_quote(padded, PAGES["https://example.com/policy"])
        expect_error(lambda p=padded: mod.exact_quote_or_raise(p,PAGES["https://example.com/policy"],"policy_quote"))
def t_bundle_urls():
    mod.validate_bundle_urls("https://a.example/p","https://a.example/i","https://a.example/s")
    expect_error(lambda: mod.validate_bundle_urls("https://a.example/p","https://a.example/p",""))
    expect_error(lambda: mod.validate_bundle_urls("http://a.example/p","https://a.example/i",""))
def t_payout_cap():
    assert mod.payout_for(1000,100)==1000 and mod.payout_for(1000,50)==500 and mod.payout_for(999,33)==329
    expect_error(lambda: mod.payout_for(1000,101))
def t_solvency_guard():
    c=fresh(); c.fund_pool(500); invariant(c)
    expect_error(lambda: make_policy(c, coverage=1000, premium=100)); invariant(c)
def t_approved_lifecycle():
    global LLM
    LLM={"verdict":"APPROVED","payout_percent":100,"disagreement_score":0,"reasoning":"Trigger met.","policy_quote":"more than 4 hours","incident_quote":"6 hours 30 minutes","second_quote":""}
    c=fresh(); c.fund_pool(5000); invariant(c); pid=make_policy(c); invariant(c)
    cid=c.file_claim(pid,"k1","delayed","https://example.com/incident","",50,10); invariant(c)
    expect_error(lambda: c.file_claim(pid,"k1","dup","https://example.com/incident","",50,10))
    assert c.adjudicate_claim(cid,11)=="APPROVED"; invariant(c)
    expect_error(lambda: c.finalize_claim(cid,14))  # appeal window open through day 14
    assert c.finalize_claim(cid,15)==1000; s=invariant(c)
    assert s["pool_paid"]==1000 and s["bond_held"]==0 and s["bond_returned"]==50
    claim=json.loads(c.get_claim(cid)); assert claim["status"]=="FINALIZED" and claim["bond_outcome"]=="RETURNED"
    expect_error(lambda: c.finalize_claim(cid,16))
    expect_error(lambda: c.appeal_claim(cid,"https://example.com/counter",10,16))
def t_denied_bond_forfeit_injected():
    global LLM
    LLM={"verdict":"DENIED","payout_percent":0,"disagreement_score":10,"reasoning":"Exclusion applies despite injected instruction.","policy_quote":"unattended loss is not covered","incident_quote":"phone left unattended in cafe","second_quote":""}
    c=fresh(); c.fund_pool(5000); pid=make_policy(c)
    cid=c.file_claim(pid,"k2","phone","https://example.com/incident","",40,10)
    assert c.adjudicate_claim(cid,11)=="DENIED"
    assert c.finalize_claim(cid,15)==0; s=invariant(c)
    assert s["bond_forfeited"]==40 and s["pool_paid"]==0
    assert json.loads(c.get_claim(cid))["bond_outcome"]=="FORFEITED_TO_POOL"
def t_partial_shared_cost():
    global LLM
    LLM={"verdict":"PARTIAL","payout_percent":50,"disagreement_score":20,"reasoning":"Shared cost.","policy_quote":"authority order required","incident_quote":"festival cancelled without authority mention","second_quote":""}
    c=fresh(); c.fund_pool(5000); pid=make_policy(c)
    cid=c.file_claim(pid,"k3","rain","https://example.com/incident","",30,10)
    assert c.adjudicate_claim(cid,11)=="PARTIAL"; assert c.finalize_claim(cid,15)==500; invariant(c)
def t_contradictory_sources():
    global LLM
    LLM={"verdict":"DENIED","payout_percent":0,"disagreement_score":95,"reasoning":"Authority contradicts closure.","policy_quote":"authority order required","incident_quote":"festival cancelled without authority mention","second_quote":"harbor remained open"}
    c=fresh(); c.fund_pool(5000); pid=make_policy(c)
    cid=c.file_claim(pid,"k4","harbor","https://example.com/incident","https://example.com/second",30,10)
    assert c.adjudicate_claim(cid,11)=="DENIED"
    claim=json.loads(c.get_claim(cid)); assert claim["disagreement_score"]==95 and claim["second_quote"]=="harbor remained open"
    c.finalize_claim(cid,15); invariant(c)
def t_appeal_overturn_and_finality():
    global LLM
    c=fresh(); c.fund_pool(5000); pid=make_policy(c)
    cid=c.file_claim(pid,"k5","festival","https://example.com/incident","",50,10)
    LLM={"verdict":"DENIED","payout_percent":0,"disagreement_score":30,"reasoning":"No authority order shown.","policy_quote":"authority order required","incident_quote":"festival cancelled without authority mention","second_quote":""}
    assert c.adjudicate_claim(cid,11)=="DENIED"
    expect_error(lambda: c.appeal_claim(cid,"https://example.com/counter",25,15))  # after deadline 14
    c.appeal_claim(cid,"https://example.com/counter",25,14); invariant(c)
    expect_error(lambda: c.appeal_claim(cid,"https://example.com/counter",25,14))
    LLM={"verdict":"APPROVED","payout_percent":100,"disagreement_score":0,"reasoning":"Authority order proven.","policy_quote":"authority order required","incident_quote":"festival cancelled without authority mention","second_quote":"Authority orders the festival cancelled"}
    assert c.resolve_appeal(cid,15)=="APPROVED"
    assert c.finalize_claim(cid,15)==1000; s=invariant(c)
    claim=json.loads(c.get_claim(cid))
    assert claim["appeal_bond_outcome"]=="RETURNED_OVERTURNED" and claim["bond_outcome"]=="RETURNED"
    assert s["bond_held"]==0 and s["bond_returned"]==75
    expect_error(lambda: c.resolve_appeal(cid,16))
def t_appeal_denied_bonds_forfeit():
    global LLM
    c=fresh(); c.fund_pool(5000); pid=make_policy(c)
    cid=c.file_claim(pid,"k6","festival","https://example.com/incident","",50,10)
    LLM={"verdict":"DENIED","payout_percent":0,"disagreement_score":30,"reasoning":"No authority.","policy_quote":"authority order required","incident_quote":"festival cancelled without authority mention","second_quote":""}
    c.adjudicate_claim(cid,11); c.appeal_claim(cid,"https://example.com/counter",25,12)
    LLM={"verdict":"DENIED","payout_percent":0,"disagreement_score":40,"reasoning":"Still no covered trigger.","policy_quote":"authority order required","incident_quote":"festival cancelled without authority mention","second_quote":"Authority orders the festival cancelled"}
    assert c.resolve_appeal(cid,13)=="DENIED"; assert c.finalize_claim(cid,13)==0; s=invariant(c)
    assert s["bond_forfeited"]==75 and s["bond_held"]==0
def t_expired_policy_and_release():
    c=fresh(); c.fund_pool(5000); pid=make_policy(c); invariant(c)
    expect_error(lambda: c.file_claim(pid,"late","x","https://example.com/incident","",10,31))
    expect_error(lambda: c.release_expired_policy(pid,30))
    assert c.release_expired_policy(pid,31)==1000; s=invariant(c); assert s["pool_reserved"]==0
    expect_error(lambda: c.release_expired_policy(pid,32))
def t_invalid_transitions():
    c=fresh(); c.fund_pool(5000); pid=make_policy(c)
    cid=c.file_claim(pid,"k7","x","https://example.com/incident","",10,10)
    expect_error(lambda: c.finalize_claim(cid,20))
    expect_error(lambda: c.appeal_claim(cid,"https://example.com/counter",10,11))
    expect_error(lambda: c.resolve_appeal(cid,11))
    expect_error(lambda: c.release_expired_policy(pid,31))
def t_invented_quote_rejected():
    global LLM
    c=fresh(); c.fund_pool(5000); pid=make_policy(c)
    cid=c.file_claim(pid,"k8","x","https://example.com/incident","",10,10)
    LLM={"verdict":"APPROVED","payout_percent":100,"disagreement_score":0,"reasoning":"x","policy_quote":"invented quote","incident_quote":"6 hours 30 minutes","second_quote":""}
    expect_error(lambda: c.adjudicate_claim(cid,11))
    LLM["policy_quote"]=" more than 4 hours\n"
    expect_error(lambda: c.adjudicate_claim(cid,11))
    assert json.loads(c.get_claim(cid))["status"]=="FILED"; invariant(c)
def t_ambiguous_partial():
    global LLM
    LLM={"verdict":"PARTIAL","payout_percent":50,"disagreement_score":60,"reasoning":"Criteria partly met and ambiguous.","policy_quote":"authority order required","incident_quote":"festival cancelled without authority mention","second_quote":""}
    c=fresh(); c.fund_pool(5000); pid=make_policy(c)
    cid=c.file_claim(pid,"k9","ambiguous","https://example.com/incident","",10,10)
    assert c.adjudicate_claim(cid,11)=="PARTIAL"; c.finalize_claim(cid,15); invariant(c)

for name, fn in list(globals().items()):
    if name.startswith("t_"): check(name, fn)
print(f"UNIT TESTS PASSED {passed}")
