// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";

import {IChatModel} from "../../src/interfaces/IChatModel.sol";

/// @title MockChatModel
/// @notice Deterministic mock implementation of `IChatModel` for fast unit and fuzz testing.
contract MockChatModel is IChatModel {
    ////////////////////////////////////////////////////////////////////////////
    // TYPES & LIBRARIES
    ////////////////////////////////////////////////////////////////////////////

    using Strings for uint256;

    ////////////////////////////////////////////////////////////////////////////
    // STORAGE
    ////////////////////////////////////////////////////////////////////////////

    /// @notice When true, `chat` and `replay` revert with `MockRevert()`.
    bool public shouldRevert;

    /// @notice Optional per-(prompt, seed) canned reply overrides.
    mapping(bytes32 key => bytes reply) private _customReplies;

    ////////////////////////////////////////////////////////////////////////////
    // ERRORS
    ////////////////////////////////////////////////////////////////////////////

    /// @notice Thrown when `shouldRevert` is enabled.
    error MockRevert();

    ////////////////////////////////////////////////////////////////////////////
    // EXTERNAL FUNCTIONS
    ////////////////////////////////////////////////////////////////////////////

    /// @notice Toggles revert behavior for adversarial testing.
    /// @param shouldRevert_ Whether `chat` and `replay` should revert.
    function setShouldRevert(bool shouldRevert_) external {
        shouldRevert = shouldRevert_;
    }

    /// @notice Configures a specific reply for a given `(prompt, seed)` pair.
    /// @param prompt The exact prompt bytes.
    /// @param seed The replay seed.
    /// @param reply The reply bytes to return.
    function setReply(bytes calldata prompt, bytes32 seed, bytes calldata reply) external {
        _customReplies[keccak256(abi.encode(prompt, seed))] = reply;
    }

    /// @inheritdoc IChatModel
    function chat(bytes calldata prompt) external view returns (Answer memory) {
        if (shouldRevert) revert MockRevert();
        bytes32 seed = keccak256(abi.encode(block.number, block.timestamp, msg.sender, keccak256(prompt)));
        return _answer(prompt, seed);
    }

    /// @inheritdoc IChatModel
    function replay(bytes calldata prompt, bytes32 seed) external view returns (Answer memory) {
        if (shouldRevert) revert MockRevert();
        return _answer(prompt, seed);
    }

    /// @inheritdoc IChatModel
    function card() external pure returns (string memory) {
        return '{"name":"MockChatModel","version":"1"}';
    }

    /// @inheritdoc IERC165
    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == type(IERC165).interfaceId || interfaceId == type(IChatModel).interfaceId;
    }

    ////////////////////////////////////////////////////////////////////////////
    // INTERNAL FUNCTIONS
    ////////////////////////////////////////////////////////////////////////////

    function _answer(bytes calldata prompt, bytes32 seed) internal view returns (Answer memory) {
        bytes memory custom = _customReplies[keccak256(abi.encode(prompt, seed))];
        bytes memory reply =
            custom.length > 0 ? custom : abi.encodePacked("mock:", prompt, ":", uint256(seed).toHexString(32));

        return Answer({read: prompt, reply: reply, seed: seed});
    }
}
