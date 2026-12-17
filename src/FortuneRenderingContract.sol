// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";
import {ERC721TL} from "tl-creator-contracts-4.1.1/erc-721/ERC721TL.sol";
import {
    IGenArtRenderingContract,
    IRenderingContract
} from "tl-creator-contracts-4.1.1/interfaces/IGenArtRenderingContract.sol";

import {IChatModel} from "./interfaces/IChatModel.sol";

/// @title Fortune Rendering Contract
/// @notice A custom generative art rendering contract for ERC721TL that dynamically derives
///         token extra params from an on-chain ChatEVM (`IChatModel`) instance.
/// @dev Implements `IGenArtRenderingContract` (ERC-165 id `0xdd4085f1`) and `IRenderingContract`
///      (ERC-165 id `0xc87b56dd`), mirroring `GenArtRenderingContract` from `tl-creator-contracts`
///      except that `getExtraParams` is computed on demand via `IChatModel.replay` and curated
///      seed overrides are permanently disabled (`getSeed` always returns disabled).
///
/// @dev CHATEVM INTEGRATION:
///      For any `tokenId`, `getExtraParams(tokenId)` computes `seed = keccak256(abi.encode(tokenId))`,
///      calls `CHAT_MODEL.replay(bytes(PROMPT), seed)` with `PROMPT = "Tell me my fortune"`, and
///      returns a single `ExtraParams` entry:
///        - `ExtraParams({name: "fortune", value: string(answer.reply)})`
///      If `CHAT_MODEL` is set to `address(0)` (e.g. on testnets where ChatEVM is not deployed),
///      `getExtraParams` skips the external call and returns `"hello world"` as the `fortune` value.
///      Off-chain callers invoking `getExtraParams` via `eth_call` against ChatEVM should provide a
///      generous gas limit (ChatEVM's model card advises `16,777,216` gas; typical execution uses
///      6M-14.6M gas).
contract FortuneRenderingContract is IGenArtRenderingContract {
    ////////////////////////////////////////////////////////////////////////////
    // TYPES & LIBRARIES
    ////////////////////////////////////////////////////////////////////////////

    using Strings for uint256;

    ////////////////////////////////////////////////////////////////////////////
    // STORAGE
    ////////////////////////////////////////////////////////////////////////////

    /// @notice Role hash queried on `NFT_CONTRACT` to authorize creator admins.
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");

    /// @notice Prompt sent to `CHAT_MODEL.replay`.
    string public constant PROMPT = "Tell me my fortune";

    /// @notice Extra param key for the ChatEVM reply string.
    string public constant PARAM_FORTUNE = "fortune";

    /// @notice Fallback reply returned when `CHAT_MODEL` is `address(0)` (e.g. on testnets).
    string public constant FALLBACK_FORTUNE = "hello world";

    /// @notice The ERC721TL collection served by this rendering contract.
    address public immutable NFT_CONTRACT;

    /// @notice On-chain ChatEVM (`IChatModel`) contract queried by `getExtraParams`, or `address(0)` for fallback mode.
    IChatModel public immutable CHAT_MODEL;

    string private _baseUri;
    string private _scriptUri;
    uint256 private _activeScriptVersion;

    ////////////////////////////////////////////////////////////////////////////
    // ERRORS
    ////////////////////////////////////////////////////////////////////////////

    /// @notice Thrown when a required contract address is zero or has no deployed bytecode.
    error InvalidAddress();

    /// @notice Thrown when attempting to set the active script version to 0.
    error InvalidScriptVersion();

    /// @notice Thrown when the caller is neither the `NFT_CONTRACT` owner nor an `ADMIN_ROLE` holder.
    error NotApprovedSender();

    /// @notice Thrown when `tokenURI` is called by an address other than `NFT_CONTRACT`.
    error NotNftContract();

    ////////////////////////////////////////////////////////////////////////////
    // CONSTRUCTOR
    ////////////////////////////////////////////////////////////////////////////

    /// @notice Deploys the rendering contract for a specific ERC721TL collection and chat model.
    /// @param initNftContract The ERC721TL contract this renderer serves.
    /// @param initBaseUri The base URI used to build each token pointer (`<baseUri>/<tokenId>`).
    /// @param chatModel Address of the deployed `IChatModel` contract, or `address(0)` to return `"hello world"`.
    constructor(address initNftContract, string memory initBaseUri, address chatModel) {
        if (initNftContract == address(0) || initNftContract.code.length == 0) revert InvalidAddress();
        if (chatModel != address(0) && chatModel.code.length == 0) revert InvalidAddress();

        NFT_CONTRACT = initNftContract;
        CHAT_MODEL = IChatModel(chatModel);
        _baseUri = initBaseUri;
        _activeScriptVersion = 1;

        // forge-lint: disable-next-line(reentrancy-events)
        emit BaseUriSet(initBaseUri);
    }

    ////////////////////////////////////////////////////////////////////////////
    // EXTERNAL FUNCTIONS
    ////////////////////////////////////////////////////////////////////////////

    /// @notice Sets the base URI used to build each token pointer (`<baseUri>/<tokenId>`).
    /// @dev Restricted to the NFT owner or an admin. Emits a batch metadata refresh on `NFT_CONTRACT`.
    /// @param newBaseUri The new base URI (should NOT end in a slash).
    function setBaseUri(string calldata newBaseUri) external {
        if (!_isApprovedSender(msg.sender)) revert NotApprovedSender();

        _baseUri = newBaseUri;
        emit BaseUriSet(newBaseUri);

        ERC721TL nft = ERC721TL(NFT_CONTRACT);
        nft.emitMetadataUpdateEventBatchToken(1, nft.totalSupply());
    }

    /// @notice Sets the convenience pointer to the generative script (e.g., an https or ipfs URL).
    /// @dev Restricted to the NFT owner or an admin. Emits a batch metadata refresh on `NFT_CONTRACT`.
    /// @param newScriptUri The new script URI.
    function setScriptUri(string calldata newScriptUri) external {
        if (!_isApprovedSender(msg.sender)) revert NotApprovedSender();

        _scriptUri = newScriptUri;
        emit ScriptUriSet(newScriptUri);

        ERC721TL nft = ERC721TL(NFT_CONTRACT);
        nft.emitMetadataUpdateEventBatchToken(1, nft.totalSupply());
    }

    /// @notice Stores one chunk of the generative script in event logs as a permanent on-chain archive.
    /// @dev Restricted to the NFT owner or an admin. Emits only an event (not stored in contract state).
    /// @param version The script revision this chunk belongs to.
    /// @param chunkIndex The 0-based position of this chunk within `version`.
    /// @param chunk The raw script bytes for this chunk.
    function storeScriptChunk(uint256 version, uint256 chunkIndex, bytes memory chunk) external {
        if (!_isApprovedSender(msg.sender)) revert NotApprovedSender();

        emit GenerativeScriptChunk(version, chunkIndex, chunk);
    }

    /// @notice Sets the canonical script version off-chain renderers should assemble and run.
    /// @dev Restricted to the NFT owner or an admin. Emits a batch metadata refresh on `NFT_CONTRACT`.
    ///      Version 0 is reserved as unset and rejected.
    /// @param version The script version to make canonical (must be non-zero).
    function setActiveScriptVersion(uint256 version) external {
        if (!_isApprovedSender(msg.sender)) revert NotApprovedSender();
        if (version == 0) revert InvalidScriptVersion();

        _activeScriptVersion = version;
        emit ActiveScriptVersionSet(version);

        ERC721TL nft = ERC721TL(NFT_CONTRACT);
        nft.emitMetadataUpdateEventBatchToken(1, nft.totalSupply());
    }

    /// @inheritdoc IRenderingContract
    /// @dev Returns `<baseUri>/<tokenId>`. Callable only by `NFT_CONTRACT`.
    function tokenURI(uint256 tokenId) external view returns (string memory) {
        if (msg.sender != NFT_CONTRACT) revert NotNftContract();
        return string.concat(_baseUri, "/", tokenId.toString());
    }

    /// @inheritdoc IGenArtRenderingContract
    function getActiveScriptVersion() external view returns (uint256) {
        return _activeScriptVersion;
    }

    /// @inheritdoc IGenArtRenderingContract
    function getBaseUri() external view returns (string memory) {
        return _baseUri;
    }

    /// @inheritdoc IGenArtRenderingContract
    /// @dev Queries `CHAT_MODEL.replay` with `PROMPT` and `keccak256(abi.encode(tokenId))`,
    ///      returning `fortune` as the token's sole extra param. Returns `"hello world"` when
    ///      `CHAT_MODEL` is `address(0)`.
    function getExtraParams(uint256 tokenId) external view returns (ExtraParams[] memory) {
        string memory fortune = address(CHAT_MODEL) == address(0)
            ? FALLBACK_FORTUNE
            : string(CHAT_MODEL.replay(bytes(PROMPT), keccak256(abi.encode(tokenId))).reply);

        ExtraParams[] memory params = new ExtraParams[](1);
        params[0] = ExtraParams({name: PARAM_FORTUNE, value: fortune});
        return params;
    }

    /// @inheritdoc IGenArtRenderingContract
    function getScriptUri() external view returns (string memory) {
        return _scriptUri;
    }

    /// @inheritdoc IGenArtRenderingContract
    /// @dev Curated seed overrides are disabled on this renderer; always returns a disabled seed.
    function getSeed(uint256) external pure returns (Seed memory) {
        return Seed({enabled: false, seed: bytes32(0)});
    }

    /// @inheritdoc IERC165
    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == type(IERC165).interfaceId || interfaceId == type(IRenderingContract).interfaceId
            || interfaceId == type(IGenArtRenderingContract).interfaceId;
    }

    ////////////////////////////////////////////////////////////////////////////
    // INTERNAL FUNCTIONS
    ////////////////////////////////////////////////////////////////////////////

    /// @dev Checks `NFT_CONTRACT` to verify that `sender` is either the owner or holds `ADMIN_ROLE`.
    function _isApprovedSender(address sender) internal view returns (bool) {
        ERC721TL nft = ERC721TL(NFT_CONTRACT);
        return nft.owner() == sender || nft.hasRole(ADMIN_ROLE, sender);
    }
}
