// SPDX-License-Identifier: CC0-1.0
pragma solidity 0.8.30;

import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";

/// @title IChatModel
/// @notice Minimal interface for an on-chain chat model such as ChatEVM.
/// @dev Matches the canonical IChatModel interface deployed at
///      `0x3165Ad535cFde975687fcB1999a7b6F8E9b1C6D0` on Ethereum mainnet
///      (ERC-165 interface id = `0x1086fc89`).
interface IChatModel is IERC165 {
    ////////////////////////////////////////////////////////////////////////////
    // TYPES & LIBRARIES
    ////////////////////////////////////////////////////////////////////////////

    /// @notice Structured response returned by an on-chain chat model.
    /// @param read The prompt as understood/normalized by the model.
    /// @param reply The generated reply as UTF-8 bytes.
    /// @param seed The randomness seed used to produce this reply.
    struct Answer {
        bytes read;
        bytes reply;
        bytes32 seed;
    }

    ////////////////////////////////////////////////////////////////////////////
    // EXTERNAL FUNCTIONS
    ////////////////////////////////////////////////////////////////////////////

    /// @notice Queries the model using on-chain block/caller randomness.
    /// @param prompt The prompt bytes to send to the model.
    /// @return The model's normalized prompt, reply, and seed.
    function chat(bytes calldata prompt) external view returns (Answer memory);

    /// @notice Deterministically replays a prompt against the model with an explicit seed.
    /// @param prompt The prompt bytes to send to the model.
    /// @param seed The deterministic randomness seed.
    /// @return The model's normalized prompt, reply, and seed.
    function replay(bytes calldata prompt, bytes32 seed) external view returns (Answer memory);

    /// @notice Returns a JSON model card describing the model's metadata and advised gas limits.
    /// @return JSON string describing the model.
    function card() external view returns (string memory);
}
