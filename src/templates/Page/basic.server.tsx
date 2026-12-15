import { Area, buildNodeUrl, jahiaComponent } from "@jahia/javascript-modules-library";
import { Layout } from "../Layout.jsx";
import { reference, useAuthorReader } from "../../views/Authors/data.server.js";

jahiaComponent(
  {
    componentType: "template",
    nodeType: "jnt:page",
    name: "basic",
    displayName: "Basic page",
    properties: {
      "cache.requestParameters": "search,blogPage,filter1,filter2,topic,author,authorsPage",
    },
  },
  (props: { pageType: string }, { currentNode, renderContext }) => {
    const { profileUrl } = useAuthorReader();
    const target = reference(currentNode, "authorProfileTarget");
    const url = target && profileUrl(target);
    if (url && url !== buildNodeUrl(currentNode) && !renderContext.isEditMode()) {
      const response = renderContext.getResponse() as unknown as {
        setStatus(status: number): void;
        setHeader(name: string, value: string): void;
      };
      response.setStatus(301);
      response.setHeader("Location", url);
      return null;
    }
    return (
      <Layout props={props as never} pageType={props.pageType}>
        <Area name="main" nodeType="jahiacom:pageArea" />
      </Layout>
    );
  },
);
