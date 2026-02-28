// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract HumanEscalationEscrow {
    enum State {
        OPEN,
        FUNDED,
        TAKEN,
        SUBMITTED,
        ACCEPTED,
        REJECTED,
        EXPIRED
    }

    struct Escalation {
        address agent;
        address taker;
        uint256 amount;
        uint256 submitBy;
        bytes32 taskHash;
        bytes32 responseHash;
        State state;
    }

    mapping(bytes32 => Escalation) public escalations;

    event EscalationOpened(bytes32 indexed id, address indexed agent, uint256 amount, uint256 submitBy, bytes32 taskHash);
    event EscalationTaken(bytes32 indexed id, address indexed taker);
    event EscalationSubmitted(bytes32 indexed id, bytes32 responseHash);
    event EscalationAccepted(bytes32 indexed id);
    event EscalationRejected(bytes32 indexed id);
    event EscalationExpired(bytes32 indexed id);

    function openEscalation(
        bytes32 id,
        bytes32 taskHash,
        uint256 submitBy
    ) external payable {
        Escalation storage e = escalations[id];
        require(e.agent == address(0), "already_exists");
        require(msg.value > 0, "no_funds");
        require(submitBy > block.timestamp, "bad_deadline");
        escalations[id] = Escalation({
            agent: msg.sender,
            taker: address(0),
            amount: msg.value,
            submitBy: submitBy,
            taskHash: taskHash,
            responseHash: 0x0,
            state: State.FUNDED
        });
        emit EscalationOpened(id, msg.sender, msg.value, submitBy, taskHash);
    }

    function takeEscalation(bytes32 id) external {
        Escalation storage e = escalations[id];
        require(e.state == State.FUNDED, "bad_state");
        require(e.taker == address(0), "already_taken");
        e.taker = msg.sender;
        e.state = State.TAKEN;
        emit EscalationTaken(id, msg.sender);
    }

    function submitResponse(bytes32 id, bytes32 responseHash) external {
        Escalation storage e = escalations[id];
        require(e.state == State.TAKEN, "bad_state");
        require(e.taker == msg.sender, "not_taker");
        require(block.timestamp <= e.submitBy, "expired");
        e.responseHash = responseHash;
        e.state = State.SUBMITTED;
        emit EscalationSubmitted(id, responseHash);
    }

    function accept(bytes32 id) external {
        Escalation storage e = escalations[id];
        require(e.state == State.SUBMITTED, "bad_state");
        require(e.agent == msg.sender, "not_agent");
        e.state = State.ACCEPTED;
        uint256 amount = e.amount;
        e.amount = 0;
        (bool ok, ) = e.taker.call{value: amount}("");
        require(ok, "pay_taker_failed");
        emit EscalationAccepted(id);
    }

    function reject(bytes32 id) external {
        Escalation storage e = escalations[id];
        require(e.state == State.SUBMITTED, "bad_state");
        require(e.agent == msg.sender, "not_agent");
        e.state = State.REJECTED;
        uint256 amount = e.amount;
        e.amount = 0;
        (bool ok, ) = e.agent.call{value: amount}("");
        require(ok, "refund_failed");
        emit EscalationRejected(id);
    }

    function expire(bytes32 id) external {
        Escalation storage e = escalations[id];
        require(e.state == State.TAKEN, "bad_state");
        require(block.timestamp > e.submitBy, "not_expired");
        e.state = State.EXPIRED;
        uint256 amount = e.amount;
        e.amount = 0;
        (bool ok, ) = e.agent.call{value: amount}("");
        require(ok, "refund_failed");
        emit EscalationExpired(id);
    }
}
