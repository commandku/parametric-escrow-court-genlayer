"""Official direct mode tests. Run: pytest tests/direct/test_escrow_court_direct.py -v"""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]

def setup_contract(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(str(ROOT / "parametric_escrow_court.py"))
    direct_vm.sender = direct_alice
    direct_vm.mock_web(r".*example\.com/policy.*", {"status":200,"body":"pays 100 percent when delay is more than 4 hours"})
    direct_vm.mock_web(r".*example\.com/incident.*", {"status":200,"body":"Total delay: 6 hours 30 minutes"})
    direct_vm.mock_llm(r".*", json.dumps({"verdict":"APPROVED","payout_percent":100,"disagreement_score":0,"reasoning":"Trigger met.","policy_quote":"more than 4 hours","incident_quote":"6 hours 30 minutes","second_quote":""}))
    contract.fund_pool(5000)
    pid = contract.create_policy("SkyDelay","delay","more than 4 hours",0,"none","https://example.com/policy",1000,100,1,30,3)
    return contract, pid

def test_lifecycle_and_invariant(direct_vm, direct_deploy, direct_alice):
    contract, pid = setup_contract(direct_vm, direct_deploy, direct_alice)
    cid = contract.file_claim(pid,"k1","delayed","https://example.com/incident","",50,10)
    assert contract.adjudicate_claim(cid,11) == "APPROVED"
    assert contract.finalize_claim(cid,15) == 1000
    state = json.loads(contract.get_state())
    assert state["invariant_ok"] is True and state["pool_paid"] == 1000 and state["bond_held"] == 0

def test_validator_rejects_invented_quote(direct_vm, direct_deploy, direct_alice):
    contract, pid = setup_contract(direct_vm, direct_deploy, direct_alice)
    cid = contract.file_claim(pid,"k1","delayed","https://example.com/incident","",50,10)
    contract.adjudicate_claim(cid,11)
    invented = {"verdict":"APPROVED","payout_percent":100,"disagreement_score":0,"reasoning":"x","policy_quote":"invented quote","incident_quote":"6 hours 30 minutes","second_quote":""}
    assert direct_vm.run_validator(leader_result=invented) is False
    padded = dict(invented); padded["policy_quote"] = " more than 4 hours\n"
    assert direct_vm.run_validator(leader_result=padded) is False
    valid = dict(invented); valid["policy_quote"] = "more than 4 hours"
    assert direct_vm.run_validator(leader_result=valid) is True
