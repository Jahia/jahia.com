import { jahiaComponent } from "@jahia/javascript-modules-library";
import { useTranslation } from "react-i18next";
import classes from "./component.module.css";

jahiaComponent(
  { componentType: "view", nodeType: "jahiacom:summaryButton" },
  (_props, { renderContext }) => {
    const { t } = useTranslation();
    if (!renderContext.isEditMode()) return null;
    return (
      <div className={classes.editor}>
        <strong>{t("summary.editorTitle")}</strong>
        <p>{t("summary.editorHelp")}</p>
      </div>
    );
  },
);
