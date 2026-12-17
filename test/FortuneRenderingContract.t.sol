// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std-1.17.0/Test.sol";
import {ERC721TL} from "tl-creator-contracts-4.1.1/erc-721/ERC721TL.sol";
import {IGenArtRenderingContract} from "tl-creator-contracts-4.1.1/interfaces/IGenArtRenderingContract.sol";
import {IMutableMetadata} from "tl-creator-contracts-4.1.1/interfaces/IMutableMetadata.sol";

import {FortuneRenderingContract} from "../src/FortuneRenderingContract.sol";
import {IChatModel} from "../src/interfaces/IChatModel.sol";
import {MockChatModel} from "./mocks/MockChatModel.sol";

contract FortuneRenderingContractTest is Test {
    ////////////////////////////////////////////////////////////////////////////
    // EVENTS
    ////////////////////////////////////////////////////////////////////////////

    // gen art events
    event GenerativeScriptChunk(uint256 indexed version, uint256 indexed chunkIndex, bytes chunk);
    event ActiveScriptVersionSet(uint256 indexed version);
    event BaseUriSet(string baseUri);
    event ScriptUriSet(string scriptUri);
    // erc-4906 metadata events (emitted by the nft contract)
    event BatchMetadataUpdate(uint256 _fromTokenId, uint256 _toTokenId);

    ////////////////////////////////////////////////////////////////////////////
    // STORAGE
    ////////////////////////////////////////////////////////////////////////////

    string public constant BASE_URI = "https://render-gen-art.com";
    address public constant ADMIN = address(0xA11CE);
    address public constant NOT_APPROVED = address(0xBEEF);

    ERC721TL public nft;
    MockChatModel public chatModel;

    ////////////////////////////////////////////////////////////////////////////
    // SETUP
    ////////////////////////////////////////////////////////////////////////////

    function setUp() public {
        address[] memory admins = new address[](0);
        nft = new ERC721TL(false);
        nft.initialize(
            "Fortune Factory", "FORTUNE", address(this), 1000, address(this), admins, true, address(0), 0, address(0)
        );

        nft.mint(address(this), "test1");
        nft.mint(address(this), "test2");
        nft.mint(address(this), "test3");

        chatModel = new MockChatModel();
    }

    ////////////////////////////////////////////////////////////////////////////
    // UNIT TESTS
    ////////////////////////////////////////////////////////////////////////////

    // --- Constructor ---

    function test_Constructor_SetsState() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        assertEq(renderer.NFT_CONTRACT(), address(nft));
        assertEq(address(renderer.CHAT_MODEL()), address(chatModel));
        assertEq(renderer.getActiveScriptVersion(), 1);
        assertEq(renderer.getBaseUri(), BASE_URI);
        assertEq(renderer.getScriptUri(), "");
    }

    function test_Constructor_EmitsBaseUriSet() public {
        vm.expectEmit(true, true, true, true);
        emit BaseUriSet(BASE_URI);
        new FortuneRenderingContract(address(nft), BASE_URI, address(chatModel));
    }

    function test_RevertWhen_ConstructorNftAddressIsZero() public {
        vm.expectRevert(FortuneRenderingContract.InvalidAddress.selector);
        new FortuneRenderingContract(address(0), BASE_URI, address(chatModel));
    }

    function test_RevertWhen_ConstructorNftAddressHasNoCode() public {
        vm.expectRevert(FortuneRenderingContract.InvalidAddress.selector);
        new FortuneRenderingContract(address(42), BASE_URI, address(chatModel));
    }

    function test_Constructor_AllowsZeroChatModel() public {
        FortuneRenderingContract renderer = new FortuneRenderingContract(address(nft), BASE_URI, address(0));
        assertEq(renderer.NFT_CONTRACT(), address(nft));
        assertEq(address(renderer.CHAT_MODEL()), address(0));
    }

    function test_RevertWhen_ConstructorChatModelHasNoCode() public {
        vm.expectRevert(FortuneRenderingContract.InvalidAddress.selector);
        new FortuneRenderingContract(address(nft), BASE_URI, address(42));
    }

    // --- tokenURI ---

    function test_TokenURI_FormatsExpectedUri() public {
        _deployActive();

        assertEq(nft.tokenURI(1), "https://render-gen-art.com/1");
        assertEq(nft.tokenURI(2), "https://render-gen-art.com/2");
        assertEq(nft.tokenURI(3), "https://render-gen-art.com/3");
    }

    function test_RevertWhen_TokenURICalledByNonNftContract() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        vm.expectRevert(FortuneRenderingContract.NotNftContract.selector);
        renderer.tokenURI(1);
    }

    // --- getExtraParams ---

    function test_GetExtraParams_ReturnsFortune() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        chatModel.setReply(bytes("Tell me my fortune"), keccak256(abi.encode(uint256(1))), bytes("patience wins"));
        chatModel.setReply(bytes("Tell me my fortune"), keccak256(abi.encode(uint256(2))), bytes("the tide turns"));

        IGenArtRenderingContract.ExtraParams[] memory p1 = renderer.getExtraParams(1);
        assertEq(p1.length, 1);
        assertEq(p1[0].name, "fortune");
        assertEq(p1[0].value, "patience wins");

        IGenArtRenderingContract.ExtraParams[] memory p2 = renderer.getExtraParams(2);
        assertEq(p2.length, 1);
        assertEq(p2[0].name, "fortune");
        assertEq(p2[0].value, "the tide turns");
    }

    function test_GetExtraParams_CallsReplayWithExactPromptAndSeed() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        bytes memory expectedPrompt = bytes("Tell me my fortune");
        bytes32 expectedSeed = keccak256(abi.encode(uint256(2)));

        vm.expectCall(address(chatModel), abi.encodeCall(IChatModel.replay, (expectedPrompt, expectedSeed)), 1);
        renderer.getExtraParams(2);
    }

    function test_GetExtraParams_ReturnsHelloWorldWhenChatModelIsZero() public {
        FortuneRenderingContract renderer = new FortuneRenderingContract(address(nft), BASE_URI, address(0));

        IGenArtRenderingContract.ExtraParams[] memory p1 = renderer.getExtraParams(1);
        assertEq(p1.length, 1);
        assertEq(p1[0].name, "fortune");
        assertEq(p1[0].value, "hello world");
    }

    function test_RevertWhen_ChatModelReverts() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);
        chatModel.setShouldRevert(true);

        vm.expectRevert(MockChatModel.MockRevert.selector);
        renderer.getExtraParams(1);
    }

    // --- setBaseUri ---

    function test_SetBaseUri_ByOwner_UpdatesTokenUriAndRefreshes() public {
        FortuneRenderingContract renderer = _deployActive();

        vm.expectEmit(true, true, true, true);
        emit BaseUriSet("ipfs://new-cid");
        vm.expectEmit(true, true, true, true);
        emit BatchMetadataUpdate(1, nft.totalSupply());
        renderer.setBaseUri("ipfs://new-cid");

        assertEq(renderer.getBaseUri(), "ipfs://new-cid");
        assertEq(nft.tokenURI(1), "ipfs://new-cid/1");
        assertEq(nft.tokenURI(3), "ipfs://new-cid/3");
    }

    function test_SetBaseUri_ByAdmin() public {
        FortuneRenderingContract renderer = _deployActive();
        _grantAdmin(ADMIN);

        vm.prank(ADMIN);
        renderer.setBaseUri("ipfs://admin-cid");

        assertEq(nft.tokenURI(2), "ipfs://admin-cid/2");
    }

    function test_RevertWhen_SetBaseUriCalledByUnapproved() public {
        FortuneRenderingContract renderer = _deployActive();

        vm.expectRevert(FortuneRenderingContract.NotApprovedSender.selector);
        vm.prank(NOT_APPROVED);
        renderer.setBaseUri("ipfs://nope");
    }

    function test_RevertWhen_SetBaseUriCalledBeforeWiringRenderer() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        vm.expectRevert(IMutableMetadata.NotRenderingContract.selector);
        renderer.setBaseUri("ipfs://new-cid");
    }

    // --- setScriptUri ---

    function test_SetScriptUri_ByOwner_StoresAndRefreshes() public {
        FortuneRenderingContract renderer = _deployActive();

        assertEq(renderer.getScriptUri(), "");

        vm.expectEmit(true, true, true, true);
        emit ScriptUriSet("ipfs://script-cid");
        vm.expectEmit(true, true, true, true);
        emit BatchMetadataUpdate(1, nft.totalSupply());
        renderer.setScriptUri("ipfs://script-cid");

        assertEq(renderer.getScriptUri(), "ipfs://script-cid");
    }

    function test_SetScriptUri_ByAdmin() public {
        FortuneRenderingContract renderer = _deployActive();
        _grantAdmin(ADMIN);

        vm.prank(ADMIN);
        renderer.setScriptUri("ipfs://admin-script");

        assertEq(renderer.getScriptUri(), "ipfs://admin-script");
    }

    function test_RevertWhen_SetScriptUriCalledByUnapproved() public {
        FortuneRenderingContract renderer = _deployActive();

        vm.expectRevert(FortuneRenderingContract.NotApprovedSender.selector);
        vm.prank(NOT_APPROVED);
        renderer.setScriptUri("ipfs://nope");
    }

    // --- getSeed ---

    function test_GetSeed_AlwaysDisabled() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        IGenArtRenderingContract.Seed memory got = renderer.getSeed(1);
        assertFalse(got.enabled);
        assertEq(got.seed, bytes32(0));
    }

    // --- storeScriptChunk ---

    function test_StoreScriptChunk_EmitsByOwner() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);
        bytes memory chunk = bytes("(function(){/* art.js part 1 */})();");

        vm.expectEmit(true, true, true, true);
        emit GenerativeScriptChunk(1, 0, chunk);
        renderer.storeScriptChunk(1, 0, chunk);
    }

    function test_StoreScriptChunk_EmitsByAdmin() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);
        _grantAdmin(ADMIN);
        bytes memory chunk = bytes("/* admin chunk */");

        vm.expectEmit(true, true, true, true);
        emit GenerativeScriptChunk(2, 0, chunk);
        vm.prank(ADMIN);
        renderer.storeScriptChunk(2, 0, chunk);
    }

    function test_RevertWhen_StoreScriptChunkCalledByUnapproved() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        vm.expectRevert(FortuneRenderingContract.NotApprovedSender.selector);
        vm.prank(NOT_APPROVED);
        renderer.storeScriptChunk(1, 0, bytes("nope"));
    }

    // --- setActiveScriptVersion ---

    function test_SetActiveScriptVersion_ByOwner_SetsEmitsAndRefreshes() public {
        FortuneRenderingContract renderer = _deployActive();

        vm.expectEmit(true, true, true, true);
        emit ActiveScriptVersionSet(2);
        vm.expectEmit(true, true, true, true);
        emit BatchMetadataUpdate(1, nft.totalSupply());
        renderer.setActiveScriptVersion(2);

        assertEq(renderer.getActiveScriptVersion(), 2);
    }

    function test_SetActiveScriptVersion_ByAdmin() public {
        FortuneRenderingContract renderer = _deployActive();
        _grantAdmin(ADMIN);

        vm.prank(ADMIN);
        renderer.setActiveScriptVersion(3);
        assertEq(renderer.getActiveScriptVersion(), 3);
    }

    function test_RevertWhen_SetActiveScriptVersionCalledByUnapproved() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        vm.expectRevert(FortuneRenderingContract.NotApprovedSender.selector);
        vm.prank(NOT_APPROVED);
        renderer.setActiveScriptVersion(2);
    }

    function test_RevertWhen_SetActiveScriptVersionIsZero() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        vm.expectRevert(FortuneRenderingContract.InvalidScriptVersion.selector);
        renderer.setActiveScriptVersion(0);
    }

    function test_RevertWhen_SetActiveScriptVersionCalledBeforeWiringRenderer() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        vm.expectRevert(IMutableMetadata.NotRenderingContract.selector);
        renderer.setActiveScriptVersion(2);
    }

    // --- ERC-165 ---

    function test_SupportsInterface() public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        // ERC-165
        assertTrue(renderer.supportsInterface(0x01ffc9a7));
        // IRenderingContract
        assertTrue(renderer.supportsInterface(0xc87b56dd));
        // IGenArtRenderingContract
        assertTrue(renderer.supportsInterface(0xdd4085f1));
        // Unsupported
        assertFalse(renderer.supportsInterface(0xffffffff));
        assertFalse(renderer.supportsInterface(0xdeadbeef));
    }

    ////////////////////////////////////////////////////////////////////////////
    // FUZZ TESTS
    ////////////////////////////////////////////////////////////////////////////

    function testFuzz_GetExtraParams_MatchesPromptAndSeed(uint256 tokenId) public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        bytes32 expectedSeed = keccak256(abi.encode(tokenId));
        IChatModel.Answer memory expectedAnswer = chatModel.replay(bytes(renderer.PROMPT()), expectedSeed);

        IGenArtRenderingContract.ExtraParams[] memory params = renderer.getExtraParams(tokenId);
        assertEq(params.length, 1);
        assertEq(params[0].name, renderer.PARAM_FORTUNE());
        assertEq(params[0].value, string(expectedAnswer.reply));
    }

    function testFuzz_GetExtraParams_IsDeterministic(uint256 tokenId) public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        IGenArtRenderingContract.ExtraParams[] memory first = renderer.getExtraParams(tokenId);
        IGenArtRenderingContract.ExtraParams[] memory second = renderer.getExtraParams(tokenId);

        assertEq(first.length, second.length);
        assertEq(first[0].name, second[0].name);
        assertEq(first[0].value, second[0].value);
    }

    function testFuzz_GetExtraParams_ZeroChatModelReturnsHelloWorld(uint256 tokenId) public {
        FortuneRenderingContract renderer = new FortuneRenderingContract(address(nft), BASE_URI, address(0));

        IGenArtRenderingContract.ExtraParams[] memory params = renderer.getExtraParams(tokenId);
        assertEq(params.length, 1);
        assertEq(params[0].name, renderer.PARAM_FORTUNE());
        assertEq(params[0].value, renderer.FALLBACK_FORTUNE());
    }

    function testFuzz_GetSeed_AlwaysDisabled(uint256 tokenId) public {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);

        IGenArtRenderingContract.Seed memory got = renderer.getSeed(tokenId);
        assertFalse(got.enabled);
        assertEq(got.seed, bytes32(0));
    }

    ////////////////////////////////////////////////////////////////////////////
    // HELPERS
    ////////////////////////////////////////////////////////////////////////////

    function _deploy(address initNftContract, string memory baseUri) internal returns (FortuneRenderingContract) {
        return new FortuneRenderingContract(initNftContract, baseUri, address(chatModel));
    }

    function _deployActive() internal returns (FortuneRenderingContract) {
        FortuneRenderingContract renderer = _deploy(address(nft), BASE_URI);
        nft.setRenderingContract(address(renderer));
        return renderer;
    }

    function _grantAdmin(address account) internal {
        address[] memory admins = new address[](1);
        admins[0] = account;
        nft.setRole(nft.ADMIN_ROLE(), admins, true);
    }
}
