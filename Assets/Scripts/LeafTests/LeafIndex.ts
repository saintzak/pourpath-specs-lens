import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {PourPathC1StartScenario} from "./PourPathC1StartScenario"
import {PourPathC2KettleScenario} from "./PourPathC2KettleScenario"
import {PourPathC3ShowMeScenario} from "./PourPathC3ShowMeScenario"
import {PourPathC4SlowScenario} from "./PourPathC4SlowScenario"
import {PourPathC4BehindScenario} from "./PourPathC4BehindScenario"
import {PourPathC5FullBrewScenario} from "./PourPathC5FullBrewScenario"
import {PourPathC5DemoSpeedScenario} from "./PourPathC5DemoSpeedScenario"
import {PourPathShotBloomScenario} from "./PourPathShotBloomScenario"
import {PourPathShotPour2Scenario} from "./PourPathShotPour2Scenario"
import {PourPathShotSlowScenario} from "./PourPathShotSlowScenario"
import {PourPathShotDoneScenario} from "./PourPathShotDoneScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "pourpath-c1-start", typename: PourPathC1StartScenario.getTypeName()},
    {id: "pourpath-c2-kettle-hold-release", typename: PourPathC2KettleScenario.getTypeName()},
    {id: "pourpath-c3-showme-ring-white", typename: PourPathC3ShowMeScenario.getTypeName()},
    {id: "pourpath-c4a-slow-amber", typename: PourPathC4SlowScenario.getTypeName()},
    {id: "pourpath-c4b-behind-pulse", typename: PourPathC4BehindScenario.getTypeName()},
    {id: "pourpath-c5a-full-brew-done", typename: PourPathC5FullBrewScenario.getTypeName()},
    {id: "pourpath-c5b-demo-speed-minute", typename: PourPathC5DemoSpeedScenario.getTypeName()},
    // Screenshot helpers (assert nothing; not tests): leave the Lens in a state for Preview capture.
    {id: "pourpath-shot-bloom", typename: PourPathShotBloomScenario.getTypeName()},
    {id: "pourpath-shot-pour2", typename: PourPathShotPour2Scenario.getTypeName()},
    {id: "pourpath-shot-slow", typename: PourPathShotSlowScenario.getTypeName()},
    {id: "pourpath-shot-done", typename: PourPathShotDoneScenario.getTypeName()},
  ]
}
