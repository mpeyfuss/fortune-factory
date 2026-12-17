// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test, console2} from "forge-std-1.17.0/Test.sol";
import {ERC721TL} from "tl-creator-contracts-4.1.1/erc-721/ERC721TL.sol";
import {IGenArtRenderingContract} from "tl-creator-contracts-4.1.1/interfaces/IGenArtRenderingContract.sol";

import {FortuneRenderingContract} from "../src/FortuneRenderingContract.sol";
import {IChatModel} from "../src/interfaces/IChatModel.sol";

contract FortuneRenderingContractForkTest is Test {
    ////////////////////////////////////////////////////////////////////////////
    // STORAGE
    ////////////////////////////////////////////////////////////////////////////

    address public constant CHATEVM_MAINNET = 0x3165Ad535cFde975687fcB1999a7b6F8E9b1C6D0;
    uint256 public constant FORK_BLOCK = 26_647_413;
    string public constant BASE_URI = "https://fortune-factory.example";

    ERC721TL public nft;
    FortuneRenderingContract public renderer;

    ////////////////////////////////////////////////////////////////////////////
    // SETUP
    ////////////////////////////////////////////////////////////////////////////

    function setUp() public {
        string memory rpcUrl = vm.envOr("ETH_RPC_URL", string(""));
        if (bytes(rpcUrl).length == 0) {
            vm.skip(true);
            return;
        }

        vm.createSelectFork("mainnet", FORK_BLOCK);

        address[] memory admins = new address[](0);
        nft = new ERC721TL(false);
        nft.initialize(
            "Fortune Factory", "FORTUNE", address(this), 1000, address(this), admins, true, address(0), 0, address(0)
        );
        nft.mint(address(this), "1");
        nft.mint(address(this), "2");
        nft.mint(address(this), "3");

        renderer = new FortuneRenderingContract(address(nft), BASE_URI, CHATEVM_MAINNET);
        nft.setRenderingContract(address(renderer));
    }

    ////////////////////////////////////////////////////////////////////////////
    // UNIT TESTS
    ////////////////////////////////////////////////////////////////////////////

    function test_Fork_ChatEVM_SupportsIChatModelInterface() public view {
        assertEq(renderer.NFT_CONTRACT(), address(nft));
        assertEq(address(renderer.CHAT_MODEL()), CHATEVM_MAINNET);
        assertEq(nft.tokenURI(3), "https://fortune-factory.example/3");
        assertTrue(IChatModel(CHATEVM_MAINNET).supportsInterface(type(IChatModel).interfaceId));
    }

    function test_Fork_GetExtraParams_ReturnsFortunesForMultipleTokens() public view {
        _assertForkReply(1);
        _assertForkReply(2);
        _assertForkReply(3);
    }

    function test_Fork_GetExtraParams_IsDeterministicAcrossBlocks() public {
        IGenArtRenderingContract.ExtraParams[] memory beforeRoll = renderer.getExtraParams(3);

        vm.roll(block.number + 100);
        vm.warp(block.timestamp + 1200);

        IGenArtRenderingContract.ExtraParams[] memory afterRoll = renderer.getExtraParams(3);

        assertEq(beforeRoll.length, 1);
        assertEq(afterRoll.length, 1);
        assertEq(beforeRoll[0].name, afterRoll[0].name);
        assertEq(beforeRoll[0].value, afterRoll[0].value);
    }

    ////////////////////////////////////////////////////////////////////////////
    // HELPERS
    ////////////////////////////////////////////////////////////////////////////

    function _assertForkReply(uint256 tokenId) internal view {
        IGenArtRenderingContract.ExtraParams[] memory params = renderer.getExtraParams(tokenId);
        assertEq(params.length, 1);
        assertEq(params[0].name, "fortune");
        assertGt(bytes(params[0].value).length, 0);

        IChatModel.Answer memory direct =
            IChatModel(CHATEVM_MAINNET).replay(bytes(renderer.PROMPT()), keccak256(abi.encode(tokenId)));
        assertEq(params[0].value, string(direct.reply));

        console2.log("tokenId:", tokenId);
        console2.log("fortune:", params[0].value);
    }
}
