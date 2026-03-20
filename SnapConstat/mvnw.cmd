@REM ----------------------------------------------------------------------------
@REM Licensed to the Apache Software Foundation (ASF) under one
@REM or more contributor license agreements.  See the NOTICE file
@REM distributed with this work for additional information
@REM regarding copyright ownership.  The ASF licenses this file
@REM to you under the Apache License, Version 2.0 (the
@REM "License"); you may not use this file except in compliance
@REM with the License.  You may obtain a copy of the License at
@REM
@REM    http://www.apache.org/licenses/LICENSE-2.0
@REM
@REM Unless required by applicable law or agreed to in writing,
@REM software distributed under the License is distributed on an
@REM "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
@REM KIND, either express or implied.  See the License for the
@REM specific language governing permissions and limitations
@REM under the License.
@REM ----------------------------------------------------------------------------

@REM ----------------------------------------------------------------------------
@REM Apache Maven Wrapper startup batch script, version 3.2.0
@REM
@REM Required ENV vars:
@REM   JAVA_HOME - location of a JDK home dir
@REM
@REM Optional ENV vars
@REM -----------------
@REM   MAVEN_OPTS - parameters passed to the Java VM when running Maven
@REM     e.g. to debug Maven itself, use
@REM       set MAVEN_OPTS=-Xdebug -Xrunjdwp:transport=dt_socket,server=y,suspend=y,address=8000
@REM   MAVEN_SKIP_RC - flag to disable loading of mavenrc files
@REM ----------------------------------------------------------------------------

@IF "%__MVNW_ARG0_NAME__%"=="" (SET "__MVNW_ARG0_NAME_=%~nx0")
@SET __ MVNW_CMD=%~f0
@SET "__MVNW_DIR=%~dp0"

@setlocal

@SET MAVEN_PROJECTBASEDIR=%MAVEN_BASEDIR%
@IF NOT "%MAVEN_PROJECTBASEDIR%"=="" goto endDetectBasedir

@SET EXEC_DIR=%CD%
@SET WD=%EXEC_DIR%
:findBaseDir
@IF EXIST "%WD%\.mvn" goto baseDirFound
@cd ..
@SET WD=%CD%
@IF "%WD%"=="%EXEC_DIR%" goto baseDirNotFound
@goto findBaseDir

:baseDirFound
@SET MAVEN_PROJECTBASEDIR=%WD%
@cd "%EXEC_DIR%"
@goto endDetectBasedir

:baseDirNotFound
@IF NOT "%MAVEN_BASEDIR%"=="" goto endDetectBasedir
@cd "%EXEC_DIR%"
@goto endDetectBasedir

:endDetectBasedir
@IF "%MVNW_VERBOSE%"=="true" @echo MAVEN_PROJECTBASEDIR=%MAVEN_PROJECTBASEDIR%

@IF NOT EXIST "%MAVEN_PROJECTBASEDIR%\.mvn\wrapper\maven-wrapper.jar" (
  @IF "%MVNW_VERBOSE%"=="true" @echo "Couldn't find .mvn\wrapper\maven-wrapper.jar, downloading it ..."
  @SET DOWNLOAD_URL="https://repo.maven.apache.org/maven2/org/apache/maven/wrapper/maven-wrapper/3.2.0/maven-wrapper-3.2.0.jar"

  @FOR /F "tokens=1,2 delims==" %%A IN (%MAVEN_PROJECTBASEDIR%\.mvn\wrapper\maven-wrapper.properties) DO (
    @IF "%%A"=="wrapperUrl" SET DOWNLOAD_URL=%%B
  )

  @FOR /F "usebackq tokens=1,2 delims==" %%A IN ("%MAVEN_PROJECTBASEDIR%\.mvn\wrapper\maven-wrapper.properties") DO (
    @IF "%%A"=="wrapperUrl" SET DOWNLOAD_URL=%%B
  )

  @SET JAR_PATH=%MAVEN_PROJECTBASEDIR%\.mvn\wrapper\maven-wrapper.jar
  @IF "%MVNW_VERBOSE%"=="true" @echo Downloading from: "%DOWNLOAD_URL%"

  @powershell -Command "&{"^
    "$webclient = new-object System.Net.WebClient;"^
    "if (-not ([string]::IsNullOrEmpty('%MVNW_USERNAME%') -and [string]::IsNullOrEmpty('%MVNW_PASSWORD%'))) {"^
    "$webclient.Credentials = new-object System.Net.NetworkCredential('%MVNW_USERNAME%', '%MVNW_PASSWORD%');"^
    "}"^
    "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $webclient.DownloadFile('%DOWNLOAD_URL%', '%JAR_PATH%')"^
    "}"
  if "%MVNW_VERBOSE%"=="true" @echo Finished downloading maven-wrapper.jar
)

@SET MAVEN_JAVA_EXE="%JAVA_HOME%\bin\java.exe"
@SET MAVEN_OPTS=%MAVEN_OPTS%

@SET MAVEN_CMD_LINE_ARGS=%MAVEN_CONFIG% %*

@SET WRAPPER_JAR="%MAVEN_PROJECTBASEDIR%\.mvn\wrapper\maven-wrapper.jar"
@SET WRAPPER_LAUNCHER=org.apache.maven.wrapper.MavenWrapperMain

@%MAVEN_JAVA_EXE% %JVM_CONFIG_MAVEN_PROPS% %MAVEN_OPTS% %MAVEN_DEBUG_OPTS% -classpath %WRAPPER_JAR% "-Dmaven.multiModuleProjectDirectory=%MAVEN_PROJECTBASEDIR%" %WRAPPER_LAUNCHER% %MAVEN_CMD_LINE_ARGS%

@set MAVEN_EXITCODE=%ERRORLEVEL%

@endlocal & SET MAVEN_EXITCODE=%MAVEN_EXITCODE%

@EXIT /B %MAVEN_EXITCODE%
